import express from "express";
import * as ctrl from "./form.controller.js";
import { protect } from "../middleware/auth.middleware.js";
import { roleCheck } from "../middleware/role.middleware.js";
import upload from "../../config/multer.config.js";

const formRoutes = express.Router();

/* ================= PUBLIC CLIENT ROUTES ================= */
formRoutes.get("/public/:slug", ctrl.getPublicFormBySlug);
formRoutes.post("/public/:slug/check-email", ctrl.checkPublicFormEmail);
formRoutes.post("/public/:slug/submit", upload.any(), ctrl.submitPublicForm);

/* ================= PROTECTED ADMIN / HR ROUTES ================= */
formRoutes.use(protect);
formRoutes.use(roleCheck("admin", "hr"));

formRoutes.get("/", ctrl.getAllForms);
formRoutes.post("/", ctrl.createForm);
formRoutes.get("/:id", ctrl.getFormById);
formRoutes.put("/:id", ctrl.updateForm);
formRoutes.patch("/:id/toggle", ctrl.toggleFormStatus);
formRoutes.delete("/:id", ctrl.deleteForm);

formRoutes.get("/:id/responses", ctrl.getFormResponses);
formRoutes.delete("/:id/responses/:responseId", ctrl.deleteFormResponse);

export default formRoutes;
