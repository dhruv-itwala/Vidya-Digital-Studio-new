import { asyncHandler } from "../utils/asyncHandler.js";
import * as service from "./form.service.js";
import Form from "./form.model.js";
import { logActivity, captureBeforeState } from "../AuditLog/AuditLog.service.js";

/* ================= ADMIN / HR CONTROLLERS ================= */

export const createForm = asyncHandler(async (req, res) => {
  const form = await service.createFormService(req.user.id, req.body);

  logActivity({
    req,
    user: req.user,
    category: "Forms",
    module: "Forms",
    action: "CREATE",
    entityId: form._id,
    entityName: form.title,
    description: `${req.user.name} created client form '${form.title}'`,
  });

  res.status(201).json({
    success: true,
    message: "Form created successfully",
    data: form,
  });
});

export const getAllForms = asyncHandler(async (req, res) => {
  const forms = await service.getAllFormsService();
  res.status(200).json({
    success: true,
    count: forms.length,
    data: forms,
  });
});

export const getFormById = asyncHandler(async (req, res) => {
  const form = await service.getFormByIdService(req.params.id);
  res.status(200).json({
    success: true,
    data: form,
  });
});

export const updateForm = asyncHandler(async (req, res) => {
  const beforeDoc = await captureBeforeState(Form, req.params.id);
  const form = await service.updateFormService(req.params.id, req.body);

  logActivity({
    req,
    user: req.user,
    category: "Forms",
    module: "Forms",
    action: "UPDATE",
    entityId: form._id,
    entityName: form.title,
    description: `${req.user.name} updated client form '${form.title}'`,
    beforeState: beforeDoc,
    afterState: form,
  });

  res.status(200).json({
    success: true,
    message: "Form updated successfully",
    data: form,
  });
});

export const toggleFormStatus = asyncHandler(async (req, res) => {
  const form = await service.toggleFormStatusService(req.params.id);

  logActivity({
    req,
    user: req.user,
    category: "Forms",
    module: "Forms",
    action: "UPDATE",
    entityId: form._id,
    entityName: form.title,
    description: `${req.user.name} ${form.isActive ? "opened" : "closed"} client form '${form.title}'`,
  });

  res.status(200).json({
    success: true,
    message: `Form is now ${form.isActive ? "active" : "closed"}`,
    data: form,
  });
});

export const deleteForm = asyncHandler(async (req, res) => {
  const beforeDoc = await captureBeforeState(Form, req.params.id);
  const result = await service.deleteFormService(req.params.id);

  logActivity({
    req,
    user: req.user,
    category: "Forms",
    severity: "WARNING",
    module: "Forms",
    action: "DELETE",
    entityId: req.params.id,
    entityName: beforeDoc?.title || "Form",
    description: `${req.user.name} deleted client form '${beforeDoc?.title || req.params.id}'`,
    beforeState: beforeDoc,
  });

  res.status(200).json({
    success: true,
    message: result.message,
  });
});

export const getFormResponses = asyncHandler(async (req, res) => {
  const data = await service.getFormResponsesService(req.params.id);
  res.status(200).json({
    success: true,
    data,
  });
});

export const deleteFormResponse = asyncHandler(async (req, res) => {
  const result = await service.deleteFormResponseService(
    req.params.id,
    req.params.responseId
  );

  logActivity({
    req,
    user: req.user,
    category: "Forms",
    severity: "WARNING",
    module: "Forms",
    action: "DELETE",
    entityId: req.params.responseId,
    description: `${req.user.name} deleted a form response`,
  });

  res.status(200).json({
    success: true,
    message: result.message,
  });
});

/* ================= PUBLIC CLIENT CONTROLLERS ================= */

export const getPublicFormBySlug = asyncHandler(async (req, res) => {
  const form = await service.getPublicFormBySlugService(req.params.slug);
  res.status(200).json({
    success: true,
    data: form,
  });
});

export const checkPublicFormEmail = asyncHandler(async (req, res) => {
  const result = await service.checkPublicFormEmailService(
    req.params.slug,
    req.body?.email
  );
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const submitPublicForm = asyncHandler(async (req, res) => {
  const result = await service.submitPublicFormService(
    req.params.slug,
    req.body,
    req.files
  );
  res.status(201).json({
    success: true,
    message: result.thankYouMessage,
    data: result,
  });
});
