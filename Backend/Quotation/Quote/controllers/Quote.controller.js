// controllers/quote.controller.js
import mongoose from "mongoose";
import Quote from "../models/Quote.model.js";
import User from "../../../StaffCRM/Users/user.model.js";
import { verifyToken } from "../../../StaffCRM/utils/jwt.util.js";
import { generateQuotePdfBuffer } from "../services/Pdf.service.js";
import { uploadBufferToCloudinary, deleteByPublicId } from "../services/Cloudinary.service.js";
import { sendEmailTemplate } from "../services/Email.service.js";
import { logActivity, captureBeforeState } from "../../../StaffCRM/AuditLog/AuditLog.service.js";

const ALLOWED_ADMIN_ROLES = ["administrative", "admin", "hr"];
const EMAIL_LOGO =
  "https://res.cloudinary.com/dmt7dysjh/image/upload/v1763372867/ft5zwscplj5kjthohc1y.png";

const buildSafeFilenameBase = (name = "client") => {
  const safeName =
    String(name)
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .replace(/_+/g, "_")
      .slice(0, 50) || "client";
  return `${safeName}_${Date.now()}`;
};

const trySendQuoteEmail = async ({ client, uploadUrl, notes, subtotal }) => {
  if (!client?.email || client.email.trim() === "") return false;
  try {
    await sendEmailTemplate({
      to: client.email,
      subject: "Quotation from Vidya Digital Studio",
      templateName: "quoteEmailTemplate",
      data: {
        client,
        emailLogo: EMAIL_LOGO,
        pdfUrl: uploadUrl,
        expireDays: process.env.PDF_EXPIRE_DAYS || 7,
        notes,
        subtotal,
      },
    });
    return true;
  } catch (err) {
    console.warn("Email sending failed:", err.message);
    return false;
  }
};

const resolveRequestUser = async (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.split(" ")[1];
  try {
    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id).lean();
    if (!user || !user.isActive) return null;
    user.id = user._id.toString();
    return user;
  } catch {
    return null;
  }
};

const loadServiceCatalog = async () => {
  try {
    const docs = await mongoose.connection
      .collection("service_prices")
      .find({})
      .toArray();
    const catalog = {};
    for (const doc of docs) {
      for (const [key, val] of Object.entries(doc || {})) {
        if (key !== "_id" && val && typeof val === "object") {
          catalog[key] = val;
        }
      }
    }
    return catalog;
  } catch {
    return {};
  }
};

const normalizeAndPriceItems = (rawItems, catalog, isAdminBool) => {
  return rawItems.map((item) => {
    const category = String(item?.category || "").trim();
    const service = String(item?.service || "").trim();
    const option = item?.option ? String(item.option) : null;
    const rawQty = Number(item?.quantity);
    let quantity = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;

    const catalogEntry = catalog[category]?.[service];
    let unitPrice = Number(item?.unitPrice);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) unitPrice = 0;

    let total = Number(item?.total);
    if (!Number.isFinite(total) || total < 0) total = unitPrice * quantity;

    // For non-admin public submissions, enforce authoritative prices from catalog when matched
    if (!isAdminBool && catalogEntry) {
      if (catalogEntry.priceType === "fixed") {
        unitPrice = Number(catalogEntry.price) || 0;
        quantity = 1;
        total = unitPrice;
      } else if (catalogEntry.priceType === "multiOption") {
        unitPrice = Number(catalogEntry.options?.[option] || 0);
        total = unitPrice * quantity;
      } else if (catalogEntry.priceType === "range") {
        unitPrice = Number(catalogEntry.priceRange?.[0] || 0);
        quantity = 1;
        total = unitPrice;
      } else if (catalogEntry.price !== undefined) {
        unitPrice = Number(catalogEntry.price) || 0;
        total = unitPrice * quantity;
      }
    }

    return {
      ...item,
      category,
      service,
      option,
      quantity,
      unitPrice,
      total,
    };
  });
};

export const createQuote = async (req, res) => {
  try {
    const {
      client = {},
      items = [],
      notes = [],
      duration = "",
      isAdmin,
      isApproved,
      sendEmail,
    } = req.body;

    // IMPORTANT — Keep descriptions as array OR string
    const normalizedItems = items;

    const isAdminBool =
      isAdmin === true ||
      isAdmin === "true" ||
      isAdmin === 1 ||
      isAdmin === "1";

    const isApprovedBool =
      isApproved === true ||
      isApproved === "true" ||
      isApproved === 1 ||
      isApproved === "1";

    const hasExplicitSendEmail = sendEmail !== undefined && sendEmail !== null;
    const sendEmailBool =
      sendEmail === true ||
      sendEmail === "true" ||
      sendEmail === 1 ||
      sendEmail === "1";

    // In admin mode, email is only sent when explicitly ticked (sendEmail === true)
    const shouldSendEmail = isAdminBool
      ? sendEmailBool
      : hasExplicitSendEmail
      ? sendEmailBool
      : true;

    if (!client.name || !String(client.name).trim()) {
      return res.status(400).json({
        success: false,
        message: "client.name required",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one service item is required",
      });
    }

    const requestUser = await resolveRequestUser(req);
    if (requestUser) {
      req.user = requestUser;
    }

    // Require authenticated Admin/HR/Administrative session to generate Admin-signed quotations
    if (isAdminBool) {
      if (!requestUser) {
        return res.status(401).json({
          success: false,
          message: "Authentication required for Admin quotations",
        });
      }
      if (!ALLOWED_ADMIN_ROLES.includes(requestUser.role)) {
        return res.status(403).json({
          success: false,
          message: "Forbidden: Only Admin and HR can create Admin quotations",
        });
      }
    }

    const catalog = isAdminBool ? {} : await loadServiceCatalog();
    const pricedItems = normalizeAndPriceItems(items, catalog, isAdminBool);

    const pdfBuffer = await generateQuotePdfBuffer({
      client,
      items: pricedItems,
      notes,
      duration,
      isAdmin: isAdminBool,
      isApproved: isApprovedBool,
    });

    const filenameBase = buildSafeFilenameBase(client.name);
    const upload = await uploadBufferToCloudinary(pdfBuffer, filenameBase);
    const pdfUrl = upload.url.replace("/upload/", "/upload/fl_attachment/");

    const subtotal = pricedItems.reduce(
      (sum, i) => sum + (Number(i.total) || 0),
      0
    );

    const quote = await Quote.create({
      client,
      items: pricedItems,
      notes,
      subtotal,
      duration,
      isAdmin: isAdminBool,
      isApproved: isApprovedBool,
      pdfUrl,
      cloudinaryPublicId: upload.public_id,
      expiresAt: upload.expires_at,
      emailSent: false,
    });

    // Only send email when allowed (admin tickbox checked or user submission) AND email is provided
    if (shouldSendEmail && client.email && client.email.trim() !== "") {
      const sent = await trySendQuoteEmail({
        client,
        uploadUrl: upload.url,
        notes,
        subtotal,
      });
      if (sent) {
        quote.emailSent = true;
        await quote.save();
      }
    }

    logActivity({
      req,
      user: req.user || null,
      category: "Quotations",
      module: "Quotations",
      action: "CREATE",
      entityId: quote._id,
      entityName: client.name,
      description: `Generated quotation PDF for '${client.name}'`,
      metadata: { subtotal: quote.subtotal, emailSent: quote.emailSent }
    });

    return res.json({
      success: true,
      pdfUrl,
      quoteId: quote._id,
      isAdmin: quote.isAdmin,
      isApproved: quote.isApproved,
      expiresAt: upload.expires_at,
      emailSent: quote.emailSent,
    });
  } catch (err) {
    console.error("createQuote error", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateQuote = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid quotation ID" });
    }

    const quote = await Quote.findById(id);
    if (!quote) {
      return res.status(404).json({ success: false, message: "Quotation not found" });
    }

    const beforeDoc = await captureBeforeState(Quote, id);

    const {
      client = quote.client,
      items = quote.items,
      notes = quote.notes || [],
      duration = quote.duration || "",
      isAdmin = true,
      isApproved = quote.isApproved,
      sendEmail = false,
    } = req.body;

    if (!client?.name || !String(client.name).trim()) {
      return res.status(400).json({
        success: false,
        message: "client.name required",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one service item is required",
      });
    }

    const isAdminBool =
      isAdmin === true || isAdmin === "true" || isAdmin === 1 || isAdmin === "1";
    const isApprovedBool =
      isApproved === true || isApproved === "true" || isApproved === 1 || isApproved === "1";
    const sendEmailBool =
      sendEmail === true || sendEmail === "true" || sendEmail === 1 || sendEmail === "1";

    const pricedItems = normalizeAndPriceItems(items, {}, true);
    const subtotal = pricedItems.reduce(
      (sum, i) => sum + (Number(i.total) || 0),
      0
    );

    const pdfBuffer = await generateQuotePdfBuffer({
      client,
      items: pricedItems,
      notes,
      duration,
      isAdmin: isAdminBool,
      isApproved: isApprovedBool,
    });

    const filenameBase = buildSafeFilenameBase(client.name);
    const upload = await uploadBufferToCloudinary(pdfBuffer, filenameBase);
    const pdfUrl = upload.url.replace("/upload/", "/upload/fl_attachment/");

    const oldPublicId = quote.cloudinaryPublicId;

    quote.client = client;
    quote.items = pricedItems;
    quote.notes = Array.isArray(notes) ? notes : [];
    quote.duration = duration;
    quote.subtotal = subtotal;
    quote.isAdmin = isAdminBool;
    quote.isApproved = isApprovedBool;
    quote.pdfUrl = pdfUrl;
    quote.cloudinaryPublicId = upload.public_id;
    quote.expiresAt = upload.expires_at;

    let emailSentNow = false;
    if (sendEmailBool && client.email && client.email.trim() !== "") {
      emailSentNow = await trySendQuoteEmail({
        client,
        uploadUrl: upload.url,
        notes: quote.notes,
        subtotal,
      });
      if (emailSentNow) {
        quote.emailSent = true;
      }
    }

    await quote.save();

    if (oldPublicId && oldPublicId !== upload.public_id) {
      try {
        await deleteByPublicId(oldPublicId);
      } catch (e) {
        console.warn("Old Cloudinary quote PDF delete warning:", e.message);
      }
    }

    logActivity({
      req,
      user: req.user || null,
      category: "Quotations",
      module: "Quotations",
      action: "UPDATE",
      entityId: quote._id,
      entityName: client.name,
      description: `Updated quotation PDF for '${client.name}'`,
      beforeState: beforeDoc,
      afterState: quote.toObject(),
      metadata: { subtotal: quote.subtotal, emailSent: emailSentNow },
    });

    return res.json({
      success: true,
      message: "Quotation updated successfully",
      pdfUrl,
      quoteId: quote._id,
      isAdmin: quote.isAdmin,
      isApproved: quote.isApproved,
      expiresAt: upload.expires_at,
      emailSent: emailSentNow,
      data: quote,
    });
  } catch (err) {
    console.error("updateQuote error", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getQuote = async (req, res) => {
  try {
    const { id } = req.params;
    const quote = await Quote.findById(id).lean();
    if (!quote)
      return res.status(404).json({ success: false, message: "Not found" });

    res.json({ success: true, data: quote });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const listQuotes = async (req, res) => {
  try {
    const quotes = await Quote.find().sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, data: quotes });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteQuote = async (req, res) => {
  try {
    const { id } = req.params;
    const quote = await Quote.findById(id);

    if (!quote)
      return res.status(404).json({ success: false, message: "not found" });

    if (quote.cloudinaryPublicId) {
      try {
        const cloudinary = (
          await import("../../../config/cloudinary.config.js")
        ).default;
        await cloudinary.uploader.destroy(quote.cloudinaryPublicId, {
          resource_type: "raw",
        });
      } catch (e) {
        console.warn("Cloudinary delete error:", e.message);
      }
    }

    await quote.deleteOne();
    
    logActivity({
      req,
      user: req.user || null,
      category: "Quotations",
      severity: "WARNING",
      module: "Quotations",
      action: "DELETE",
      entityId: id,
      description: `Deleted quotation PDF`,
    });

    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const testPdf = async (req, res) => {
  try {
    const {
      client = {},
      items = [],
      notes = [],
      duration = "",
      isAdmin,
    } = req.body;

    const normalizedItems = items;

    if (!client.name) client.name = "Test Client";
    if (!client.email) client.email = "test@example.com";

    const pdfBuffer = await generateQuotePdfBuffer({
      client,
      items: normalizedItems,
      notes,
      duration,
      isAdmin,
    });

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="test-quotation.pdf"`,
      "Content-Length": pdfBuffer.length,
    });

    return res.send(pdfBuffer);
  } catch (err) {
    console.error("PDF test error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
