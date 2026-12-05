// routes/quote.routes.js
import express from "express";
import {
  createQuote,
  updateQuote,
  getQuote,
  listQuotes,
  deleteQuote,
  testPdf,
} from "../controllers/Quote.controller.js";
import { protect } from "../../../StaffCRM/middleware/auth.middleware.js";
import { roleCheck } from "../../../StaffCRM/middleware/role.middleware.js";

const quotationRoutes = express.Router();

// Public client generation OR Admin authenticated generation (enforced inside controller when isAdmin=true)
quotationRoutes.post("/pdf/generate", createQuote);

// Protected Admin / HR management routes
quotationRoutes.get("/:id", protect, roleCheck("admin", "hr"), getQuote);
quotationRoutes.put("/:id", protect, roleCheck("admin", "hr"), updateQuote);
quotationRoutes.get("/", protect, roleCheck("admin", "hr"), listQuotes);
quotationRoutes.delete("/:id", protect, roleCheck("admin", "hr"), deleteQuote);
quotationRoutes.post("/pdf/test", protect, roleCheck("admin", "hr"), testPdf);

export default quotationRoutes;
