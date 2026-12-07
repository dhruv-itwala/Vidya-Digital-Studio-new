import express from "express";
import cors from "cors";
import "dotenv/config";
import crypto from "crypto";

// Cron Jobs
import "./config/cron.config.js";

// Configs
import { connectDB } from "./config/db.config.js";
import { getLocalIP } from "./config/ip.config.js";
import corsOptions from "./config/cors.config.js";

import { instagramRoutes } from "@it_dhruv/delta-instagram-feed";

// Import Routes
import servicePricesRoute from "./Quotation/ServicePrices/ServicePrice.routes.js";
import quotationRoutes from "./Quotation/Quote/routes/Quote.routes.js";
import invoiceRoutes from "./Invoice/routes/Invoice.routes.js";
import userRoutes from "./StaffCRM/Users/user.routes.js";
import attendenceRoutes from "./StaffCRM/Attendance/attendance.routes.js";
import kioskRoutes from "./StaffCRM/Kiosk/kiosk.routes.js";
import reportRoutes from "./StaffCRM/Report/report.routes.js";
import holidayRoutes from "./StaffCRM/Holidays/holiday.routes.js";
import taskRoutes from "./StaffCRM/Tasks/task.routes.js";
import leaveRoutes from "./StaffCRM/Leaves/leave.routes.js";
import todoRoutes from "./StaffCRM/Todo/todo.routes.js";
import LeadsRoutes from "./StaffCRM/Leads/Lead.routes.js";
import ClientRoutes from "./StaffCRM/Clients/Client.routes.js";
import ClientPortalRoutes from "./StaffCRM/Clients/ClientPortal.routes.js";
import ContentTaskRoutes from "./StaffCRM/Tasks/ContentTask.routes.js";
import ContentCalendarRoutes from "./StaffCRM/ContentCalendar/contentCalendar.routes.js";
import ContentCalendarClientRoutes from "./StaffCRM/ContentCalendar/contentCalendarClient.routes.js";
import whatsappRoutes from "./Whatsapp/whatsapp.route.js";

import influencerRoutes from "./StaffCRM/Influencers/Influencers.routes.js";
import ugcCreatorRoutes from "./StaffCRM/UGCCreators/UGCCreators.routes.js";

import auditLogRoutes from "./StaffCRM/AuditLog/AuditLog.routes.js";
import announcementRoutes from "./StaffCRM/Announcements/Announcement.routes.js";
import targetRoutes from "./StaffCRM/Targets/Target.routes.js";
import systemSettingsRoutes from "./StaffCRM/Settings/SystemSettings.routes.js";

import { globalErrorHandler } from "./StaffCRM/middleware/error.middleware.js";
import { responseCompression } from "./StaffCRM/middleware/compression.middleware.js";
import notificationRoutes from "./StaffCRM/Notifications/notification.routes.js";
import ticketRoutes from "./StaffCRM/Tickets/ticket.routes.js";
import payrollRoutes from "./StaffCRM/Payroll/payroll.routes.js";

import financeRoutes from "./Finance/routes/Finance.routes.js";
import aiAssistantRoutes from "./StaffCRM/AIAssistant/aiAssistant.routes.js";
import formRoutes from "./StaffCRM/Forms/form.routes.js";

const app = express();
const PORT = process.env.PORT || 5000;
const VERSION = process.env.VERSION || "v1.0";

// DB
connectDB();

// Middleware
app.use(cors("*"));
app.use(responseCompression);
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: true, limit: "100mb" }));

app.use((req, res, next) => {
  req.requestId = crypto.randomUUID();
  const startTime = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - startTime;
    const tag = duration > 1000 ? "⚠️ SLOW" : "⚡";
    console.log(
      `${tag} [${req.requestId}] ${req.method} ${req.originalUrl || req.url} ${res.statusCode} (${duration}ms)`
    );
  });

  next();
});

// Routes
app.get(`/api/${VERSION}`, (req, res) => {
  res.send("API Working");
});

// Health Check Route
app.get("/ping", (req, res) => res.status(200).send("✅ App is awake."));

// Service Pricing Routes
app.use(`/api/${VERSION}/service-prices`, servicePricesRoute);

//Quotation Routes
app.use(`/api/${VERSION}/quotation`, quotationRoutes);

// Invoice Routes
app.use(`/api/${VERSION}/invoice`, invoiceRoutes);

// Whatsapp Routes
app.use(`/api/${VERSION}/whatsapp`, whatsappRoutes);

// Instagram Routes
app.use(`/api/${VERSION}/instagram`, instagramRoutes);

// User Routes
app.use(`/api/${VERSION}/users`, userRoutes);

// Attendence Routes
app.use(`/api/${VERSION}/attendance`, attendenceRoutes);
app.use(`/api/${VERSION}/kiosk`, kioskRoutes);

// Holiday Routes
app.use(`/api/${VERSION}/holiday`, holidayRoutes);

//Leave Routes
app.use(`/api/${VERSION}/leave`, leaveRoutes);

// Report Routes
app.use(`/api/${VERSION}/reports`, reportRoutes);

// Task Routes
app.use(`/api/${VERSION}/tasks`, taskRoutes);

// To-do Routes
app.use(`/api/${VERSION}/todo`, todoRoutes);

// Announcement Routes
app.use(`/api/${VERSION}/announcements`, announcementRoutes);

// Target Routes
app.use(`/api/${VERSION}/targets`, targetRoutes);

// System Settings Routes
app.use(`/api/${VERSION}/settings`, systemSettingsRoutes);

// Client Routes
app.use(`/api/${VERSION}/clients`, ClientRoutes);
app.use(`/api/${VERSION}/client-portal`, ClientPortalRoutes);

// Content Task Routes
app.use(`/api/${VERSION}/content-tasks`, ContentTaskRoutes);

// Content Calendar Google Sheets Routes
app.use(`/api/${VERSION}/content-calendar`, ContentCalendarRoutes);
app.use(`/api/${VERSION}/client-portal/content-calendar`, ContentCalendarClientRoutes);

// Lead Routes
app.use(`/api/${VERSION}/leads`, LeadsRoutes);

// Influencer Routes
app.use(`/api/${VERSION}/influencers`, influencerRoutes);

// UGCCreator Routes
app.use(`/api/${VERSION}/ugccreators`, ugcCreatorRoutes);



// Audit Log Routes
app.use(`/api/${VERSION}/audit-logs`, auditLogRoutes);

//notifications  Routes
app.use(`/api/${VERSION}/notifications`, notificationRoutes);

// Ticket Routes
app.use(`/api/${VERSION}/tickets`, ticketRoutes);

// Payroll Routes
app.use(`/api/${VERSION}/payroll`, payrollRoutes);

// Finance & Expenses Routes
app.use(`/api/${VERSION}/finance`, financeRoutes);

// AI Assistant Voice & Chatbot Routes
app.use(`/api/${VERSION}/ai`, aiAssistantRoutes);

// Custom Client Forms Routes
app.use(`/api/${VERSION}/forms`, formRoutes);

app.use(globalErrorHandler);

// Start server
app.listen(PORT, "0.0.0.0", () => {
  const localIP = getLocalIP();
  console.log(
    `Server running locally ➜ http://localhost:${PORT}/api/${VERSION}`,
  );
  console.log(
    `Server running on LAN ➜ http://${localIP}:${PORT}/api/${VERSION}`,
  );
});
