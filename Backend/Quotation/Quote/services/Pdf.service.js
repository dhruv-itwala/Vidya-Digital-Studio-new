// services/Pdf.service.js
import fs from "fs";
import path from "path";
import os from "os";
import puppeteer from "puppeteer-core";
import chromium from "@sparticuz/chromium";
import ejs from "ejs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 🔥 MAX PERFORMANCE SETTINGS
chromium.setHeadlessMode = true;
chromium.setGraphicsMode = false; // skip GPU rasterization

let cachedBrowser = null;

const getChromeExecutablePath = () => {
  const possiblePaths = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium",
  ];
  for (const p of possiblePaths) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
};

const getBrowserInstance = async () => {
  if (cachedBrowser) {
    try {
      if (cachedBrowser.isConnected()) return cachedBrowser;
    } catch (e) {
      console.log("Cached browser disconnected. Launching a new one...");
    }
  }

  const uniqueProfileDir = path.join(
    os.tmpdir(),
    `puppeteer_quote_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
  );

  const defaultArgs = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--no-zygote",
    "--disable-extensions",
    "--disable-software-rasterizer",
  ];

  if (process.platform === "win32") {
    const localPuppeteer = await import("puppeteer");
    const chromePath = getChromeExecutablePath();
    const launchOptions = {
      headless: true,
      userDataDir: uniqueProfileDir,
      args: defaultArgs,
    };
    if (chromePath) {
      launchOptions.executablePath = chromePath;
    }
    cachedBrowser = await localPuppeteer.default.launch(launchOptions);
  } else {
    let execPath;
    try {
      execPath = await chromium.executablePath();
    } catch (e) {
      execPath = getChromeExecutablePath();
    }

    cachedBrowser = await puppeteer.launch({
      args: [...(chromium.args || []), ...defaultArgs],
      defaultViewport: chromium.defaultViewport,
      executablePath: execPath,
      userDataDir: uniqueProfileDir,
      headless: true,
    });
  }

  cachedBrowser.on("disconnected", () => {
    console.log("Puppeteer browser disconnected. Clearing cache.");
    cachedBrowser = null;
  });

  return cachedBrowser;
};

/**
 * Paginate rows by measuring heights
 */
async function paginateRowsByHeight(page, items, css) {
  console.time("PDF | paginateRowsByHeight");

  await page.setViewport({
    width: 794,
    height: 1122,
    deviceScaleFactor: 1,
  });

  try {
    const html = `
<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
${css}
body { margin:0; padding:0; box-sizing:border-box; }
.main-content { margin-top: calc(var(--top-offset)); padding: 0 20px; }
.page-body { padding:0; }
.items-table { width:100%; border-collapse:collapse; table-layout:fixed; }
.items-table td, .items-table th {
  padding:12px;
  font-size:16px;
  vertical-align:top;
  border:1px solid #000;
  word-break:break-word;
}
ul { margin:0; padding-left:16px; }
</style>
</head>
<body>
<main class="main-content">
  <div class="page-body">
    <table class="items-table">
      <thead>
        <tr>
          <th>Category</th>
          <th>Service</th>
          <th>Description</th>
          <th>Quantity</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        ${items
          .map((i) => {
            const descHtml = Array.isArray(i.description)
              ? "<ul>" +
                i.description.map((d) => `<li>${escapeHtml(d)}</li>`).join("") +
                "</ul>"
              : escapeHtml(i.description || "-");

            return `
              <tr>
                <td>${escapeHtml(i.category || "")}</td>
                <td>${escapeHtml(i.service || "")}</td>
                <td>${descHtml}</td>
                <td style="text-align:center">${escapeHtml(
                  String(i.quantity || "-")
                )}</td>
                <td style="text-align:center">${escapeHtml(
                  String(i.total || 0)
                )}</td>
              </tr>`;
          })
          .join("")}
      </tbody>
    </table>
  </div>
</main>
</body>
</html>`;

    console.time("PDF | paginateRowsByHeight | setContent");
    await page.setContent(html, { waitUntil: "domcontentloaded" });
    console.timeEnd("PDF | paginateRowsByHeight | setContent");

    console.time("PDF | paginateRowsByHeight | measureRows");
    const { headerHeight, rowHeights } = await page.evaluate(() => ({
      headerHeight: document.querySelector("thead")?.offsetHeight || 48,
      rowHeights: Array.from(document.querySelectorAll("tbody tr")).map(
        (tr) => tr.offsetHeight
      ),
    }));
    console.timeEnd("PDF | paginateRowsByHeight | measureRows");

    const MAX_FIRST = Math.max(280, 440 - headerHeight);
    const MAX_NEXT = Math.max(360, 560 - headerHeight);

    let pages = [];
    let current = [];
    let height = 0;
    let limit = MAX_FIRST;

    items.forEach((item, idx) => {
      const h = rowHeights[idx] || 28;

      if (current.length > 0 && height + h > limit) {
        pages.push(current);
        current = [item];
        height = h;
        if (pages.length === 1) limit = MAX_NEXT;
      } else {
        current.push(item);
        height += h;
      }
    });

    if (current.length) pages.push(current);

    console.timeEnd("PDF | paginateRowsByHeight");
    console.log("PDF | paginateRowsByHeight | pages:", pages.length);

    return pages;
  } catch (err) {
    console.timeEnd("PDF | paginateRowsByHeight");
    throw err;
  }
}

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export const generateQuotePdfBuffer = async ({
  client = {},
  items = [],
  notes = [],
  duration,
  isAdmin,
  isApproved,
}) => {
  console.time("PDF | TOTAL");
  console.log("PDF | items:", items.length, "| notes:", notes.length);

  let page = null;

  try {
    console.time("PDF | readFiles");
    const templatePath = path.join(__dirname, "../templates/quoteTemplate.ejs");
    const cssPath = path.join(__dirname, "../templates/pdf-styles.css");

    const css = fs.readFileSync(cssPath, "utf8");
    console.timeEnd("PDF | readFiles");

    console.time("PDF | launchBrowser");
    const browser = await getBrowserInstance();
    console.timeEnd("PDF | launchBrowser");

    console.time("PDF | pagination");
    page = await browser.newPage();
    const pages = await paginateRowsByHeight(page, items, css);
    console.timeEnd("PDF | pagination");

    const subtotal = items.reduce((t, i) => t + (Number(i.total) || 0), 0);

    const defaultNotes = [
      "This quotation is system-generated and does not represent any legal, contractual, or official commitment.",
      "The prices and services mentioned are subject to change.",
      "This document is issued for estimation and discussion only.",
      "Vidya Digital Studio reserves the right to modify terms before contract.",
    ];

    const isAdminBool = ["true", true, "1", 1].includes(isAdmin);

    const finalNotes = isAdminBool
      ? [...(Array.isArray(notes) ? notes : [])]
      : [...defaultNotes, ...(Array.isArray(notes) ? notes : [])];

    console.time("PDF | EJS render");
    const html = await ejs.renderFile(templatePath, {
      client,
      items,
      pages,
      subtotal,
      notes: finalNotes,
      duration,
      css,
      isApproved,
      isAdmin: isAdminBool,
      logoUrl:
        "https://res.cloudinary.com/dmt7dysjh/image/upload/v1763035703/jtvl8nd5iux8lv3lhvvb.png",
      signatureUrl:
        "https://res.cloudinary.com/dmt7dysjh/image/upload/v1763035703/zvxeqdgxgolw6mwwydko.png",
      watermarkUrl:
        "https://res.cloudinary.com/dmt7dysjh/image/upload/v1763035782/su3nyob2kedbc9k7swb2.png",
    });
    console.timeEnd("PDF | EJS render");

    console.time("PDF | setContent+render");
    await page.setContent(html, { waitUntil: "networkidle0" });
    console.timeEnd("PDF | setContent+render");

    console.time("PDF | page.pdf");
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      timeout: 0,
    });
    console.timeEnd("PDF | page.pdf");

    console.timeEnd("PDF | TOTAL");
    return Buffer.from(pdfBuffer);
  } catch (err) {
    console.timeEnd("PDF | TOTAL");
    console.error("PDF Generation Error:", err);
    throw err;
  } finally {
    if (page) {
      await page.close().catch(() => {});
    }
  }
};
