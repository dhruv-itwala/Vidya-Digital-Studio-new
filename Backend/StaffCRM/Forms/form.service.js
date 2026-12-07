import crypto from "crypto";
import mongoose from "mongoose";
import Form, { QUESTION_TYPES } from "./form.model.js";
import FormResponse from "./formResponse.model.js";
import AppError from "../utils/AppError.js";
import {
  uploadImageToCloudinary,
  deleteFromCloudinary,
} from "../utils/cloudinaryUpload.js";

const CHOICE_TYPES = ["radio", "checkboxes", "dropdown"];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normalizeEmail = (raw = "") => String(raw || "").trim().toLowerCase();

const isValidPhoneNumber = (raw = "") => {
  const trimmed = String(raw).trim();
  if (!trimmed) return false;
  if (!/^\+?[0-9\s\-()]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15;
};

const isBareOtherValue = (val = "") => /^others?$/i.test(String(val).trim());

const generateUniqueSlug = async (title) => {
  const base =
    String(title || "form")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "client-form";

  for (let i = 0; i < 5; i++) {
    const suffix = crypto.randomBytes(3).toString("hex");
    const candidate = `${base}-${suffix}`;
    const exists = await Form.exists({ slug: candidate });
    if (!exists) return candidate;
  }
  return `${base}-${Date.now()}`;
};

const normalizeQuestions = (rawQuestions) => {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    throw new AppError("At least one question is required", 400);
  }

  return rawQuestions.map((q, index) => {
    const label = String(q?.label || "").trim();
    if (!label) {
      throw new AppError(`Question #${index + 1} label is required`, 400);
    }

    const type = String(q?.type || "short_text").trim();
    if (!QUESTION_TYPES.includes(type)) {
      throw new AppError(`Invalid question type '${type}'`, 400);
    }

    const cleanOptions = CHOICE_TYPES.includes(type)
      ? (Array.isArray(q.options) ? q.options : [])
          .map((opt) => String(opt || "").trim())
          .filter(Boolean)
      : [];

    const allowOther = CHOICE_TYPES.includes(type) ? Boolean(q?.allowOther) : false;

    if (CHOICE_TYPES.includes(type) && cleanOptions.length === 0 && !allowOther) {
      throw new AppError(
        `Question "${label}" requires at least one option`,
        400
      );
    }

    return {
      id: String(q?.id || `q_${index + 1}_${crypto.randomBytes(2).toString("hex")}`),
      label,
      type,
      placeholder: String(q?.placeholder || "").trim(),
      required: Boolean(q?.required),
      options: cleanOptions,
      allowOther,
    };
  });
};

/* ================= ADMIN: CREATE FORM ================= */
export const createFormService = async (userId, data) => {
  const title = String(data?.title || "").trim();
  if (!title) {
    throw new AppError("Form title is required", 400);
  }

  const questions = normalizeQuestions(data.questions);
  const slug = await generateUniqueSlug(title);

  const form = await Form.create({
    title,
    description: String(data?.description || "").trim(),
    slug,
    questions,
    isActive: data?.isActive !== undefined ? Boolean(data.isActive) : true,
    limitOneResponse:
      data?.limitOneResponse !== undefined ? Boolean(data.limitOneResponse) : true,
    thankYouMessage:
      String(data?.thankYouMessage || "").trim() ||
      "Thank you for submitting your details! Our team will review your response shortly.",
    createdBy: userId,
  });

  return Form.findById(form._id)
    .populate("createdBy", "name email")
    .lean();
};

/* ================= ADMIN: LIST FORMS ================= */
export const getAllFormsService = async () => {
  return Form.find()
    .populate("createdBy", "name email")
    .sort({ createdAt: -1 })
    .lean();
};

/* ================= ADMIN: GET FORM BY ID ================= */
export const getFormByIdService = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid form ID", 400);
  }
  const form = await Form.findById(id)
    .populate("createdBy", "name email")
    .lean();
  if (!form) {
    throw new AppError("Form not found", 404);
  }
  return form;
};

/* ================= ADMIN: UPDATE FORM ================= */
export const updateFormService = async (id, data) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid form ID", 400);
  }

  const form = await Form.findById(id);
  if (!form) {
    throw new AppError("Form not found", 404);
  }

  if (data.title !== undefined) {
    const title = String(data.title || "").trim();
    if (!title) throw new AppError("Form title is required", 400);
    form.title = title;
  }

  if (data.description !== undefined) {
    form.description = String(data.description || "").trim();
  }

  if (data.questions !== undefined) {
    form.questions = normalizeQuestions(data.questions);
  }

  if (data.isActive !== undefined) {
    form.isActive = Boolean(data.isActive);
  }

  if (data.limitOneResponse !== undefined) {
    form.limitOneResponse = Boolean(data.limitOneResponse);
  }

  if (data.thankYouMessage !== undefined) {
    form.thankYouMessage =
      String(data.thankYouMessage || "").trim() ||
      "Thank you for submitting your details! Our team will review your response shortly.";
  }

  await form.save();

  return Form.findById(form._id)
    .populate("createdBy", "name email")
    .lean();
};

/* ================= ADMIN: TOGGLE STATUS ================= */
export const toggleFormStatusService = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid form ID", 400);
  }
  const form = await Form.findById(id);
  if (!form) {
    throw new AppError("Form not found", 404);
  }
  form.isActive = !form.isActive;
  await form.save();
  return form;
};

/* ================= ADMIN: DELETE FORM ================= */
export const deleteFormService = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid form ID", 400);
  }

  const form = await Form.findById(id);
  if (!form) {
    throw new AppError("Form not found", 404);
  }

  const responses = await FormResponse.find({ form: id }).lean();
  for (const resp of responses) {
    for (const ans of resp.answers || []) {
      if (ans.filePublicId) {
        await deleteFromCloudinary(ans.filePublicId).catch(() => {});
      }
    }
  }

  await FormResponse.deleteMany({ form: id });
  await form.deleteOne();

  return { message: "Form and all responses deleted successfully" };
};

/* ================= PUBLIC: GET FORM BY SLUG ================= */
export const getPublicFormBySlugService = async (slug) => {
  const form = await Form.findOne({ slug: String(slug || "").trim() })
    .select("title description slug questions isActive thankYouMessage limitOneResponse")
    .lean();

  if (!form) {
    throw new AppError("Form not found", 404);
  }

  const limitOneResponse = form.limitOneResponse !== false;

  if (!form.isActive) {
    return {
      _id: form._id,
      title: form.title,
      description: form.description,
      slug: form.slug,
      isActive: false,
      limitOneResponse,
      questions: [],
    };
  }

  return {
    ...form,
    limitOneResponse,
  };
};

/* ================= PUBLIC: CHECK RESPONDENT EMAIL ================= */
export const checkPublicFormEmailService = async (slug, rawEmail) => {
  const form = await Form.findOne({ slug: String(slug || "").trim() })
    .select("_id isActive limitOneResponse")
    .lean();

  if (!form) {
    throw new AppError("Form not found", 404);
  }
  if (!form.isActive) {
    throw new AppError("This form is no longer accepting responses", 403);
  }

  const email = normalizeEmail(rawEmail);
  if (!email || !EMAIL_REGEX.test(email)) {
    throw new AppError("Please enter a valid email address", 400);
  }

  if (form.limitOneResponse === false) {
    return { alreadySubmitted: false, email };
  }

  const exists = await FormResponse.exists({
    form: form._id,
    respondentEmail: email,
  });

  return {
    alreadySubmitted: Boolean(exists),
    email,
  };
};

/* ================= PUBLIC: SUBMIT FORM ================= */
export const submitPublicFormService = async (slug, rawBody = {}, files = []) => {
  const form = await Form.findOne({ slug: String(slug || "").trim() });
  if (!form) {
    throw new AppError("Form not found", 404);
  }
  if (!form.isActive) {
    throw new AppError("This form is no longer accepting responses", 403);
  }

  const requiresUniqueEmail = form.limitOneResponse !== false;
  const respondentEmail = normalizeEmail(rawBody.respondentEmail);

  if (requiresUniqueEmail) {
    if (!respondentEmail || !EMAIL_REGEX.test(respondentEmail)) {
      throw new AppError("Please enter a valid email address to submit this form", 400);
    }

    const alreadySubmitted = await FormResponse.exists({
      form: form._id,
      respondentEmail,
    });
    if (alreadySubmitted) {
      throw new AppError(
        "You have already submitted a response using this email address.",
        409
      );
    }
  }

  let parsedAnswers = {};
  if (typeof rawBody.answers === "string") {
    try {
      parsedAnswers = JSON.parse(rawBody.answers);
    } catch {
      throw new AppError("Invalid answers format", 400);
    }
  } else if (rawBody.answers && typeof rawBody.answers === "object") {
    parsedAnswers = rawBody.answers;
  }

  const fileMap = new Map();
  for (const file of files || []) {
    if (file?.fieldname) {
      fileMap.set(file.fieldname, file);
    }
  }

  const formattedAnswers = [];

  for (const q of form.questions) {
    const rawVal = parsedAnswers[q.id];

    if (q.type === "file") {
      const uploadedFile = fileMap.get(`file_${q.id}`) || fileMap.get(q.id);

      if (!uploadedFile) {
        if (q.required) {
          throw new AppError(`"${q.label}" requires a file upload`, 400);
        }
        formattedAnswers.push({
          questionId: q.id,
          label: q.label,
          type: q.type,
          value: "",
          fileUrl: "",
          filePublicId: "",
          fileName: "",
        });
        continue;
      }

      const uploaded = await uploadImageToCloudinary(
        uploadedFile,
        "Vidya Digital Studio/form_uploads"
      );

      formattedAnswers.push({
        questionId: q.id,
        label: q.label,
        type: q.type,
        value: uploaded.secure_url,
        fileUrl: uploaded.secure_url,
        filePublicId: uploaded.public_id,
        fileName: uploadedFile.originalname || "Uploaded file",
      });
      continue;
    }

    if (q.type === "checkboxes") {
      const arr = Array.isArray(rawVal)
        ? rawVal.map((v) => String(v).trim()).filter(Boolean)
        : [];
      if (q.required && arr.length === 0) {
        throw new AppError(`Please select at least one option for "${q.label}"`, 400);
      }
      if (arr.some((v) => isBareOtherValue(v))) {
        throw new AppError(
          `Please enter details for "Other" in "${q.label}"`,
          400
        );
      }
      formattedAnswers.push({
        questionId: q.id,
        label: q.label,
        type: q.type,
        value: arr,
      });
      continue;
    }

    if (q.type === "rating") {
      const hasVal = rawVal !== undefined && rawVal !== null && rawVal !== "";
      const num = Number(rawVal);
      if (q.required && (!hasVal || Number.isNaN(num) || num < 1 || num > 5)) {
        throw new AppError(`Please provide a rating (1-5) for "${q.label}"`, 400);
      }
      formattedAnswers.push({
        questionId: q.id,
        label: q.label,
        type: q.type,
        value: hasVal && !Number.isNaN(num) ? Math.min(5, Math.max(1, num)) : "",
      });
      continue;
    }

    const strVal =
      rawVal !== undefined && rawVal !== null ? String(rawVal).trim() : "";

    if (q.required && !strVal) {
      throw new AppError(`"${q.label}" is required`, 400);
    }

    if (CHOICE_TYPES.includes(q.type) && strVal && isBareOtherValue(strVal)) {
      throw new AppError(
        `Please enter details for "Other" in "${q.label}"`,
        400
      );
    }

    if (q.type === "email" && strVal && !EMAIL_REGEX.test(strVal)) {
      throw new AppError(`Please enter a valid email address for "${q.label}"`, 400);
    }

    if (q.type === "phone" && strVal && !isValidPhoneNumber(strVal)) {
      throw new AppError(
        `Please enter a valid phone number (10-15 digits) for "${q.label}"`,
        400
      );
    }

    formattedAnswers.push({
      questionId: q.id,
      label: q.label,
      type: q.type,
      value: strVal,
    });
  }

  let response;
  try {
    response = await FormResponse.create({
      form: form._id,
      respondentEmail: requiresUniqueEmail ? respondentEmail : "",
      answers: formattedAnswers,
      submittedAt: new Date(),
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(
        "You have already submitted a response using this email address.",
        409
      );
    }
    throw err;
  }

  await Form.findByIdAndUpdate(form._id, { $inc: { responseCount: 1 } });

  return {
    responseId: response._id,
    thankYouMessage: form.thankYouMessage,
  };
};

/* ================= ADMIN: GET RESPONSES ================= */
export const getFormResponsesService = async (formId) => {
  if (!mongoose.Types.ObjectId.isValid(formId)) {
    throw new AppError("Invalid form ID", 400);
  }

  const form = await Form.findById(formId).lean();
  if (!form) {
    throw new AppError("Form not found", 404);
  }

  const responses = await FormResponse.find({ form: formId })
    .sort({ submittedAt: -1 })
    .lean();

  return { form, responses };
};

/* ================= ADMIN: DELETE SINGLE RESPONSE ================= */
export const deleteFormResponseService = async (formId, responseId) => {
  if (
    !mongoose.Types.ObjectId.isValid(formId) ||
    !mongoose.Types.ObjectId.isValid(responseId)
  ) {
    throw new AppError("Invalid form or response ID", 400);
  }

  const response = await FormResponse.findOne({ _id: responseId, form: formId });
  if (!response) {
    throw new AppError("Response not found", 404);
  }

  for (const ans of response.answers || []) {
    if (ans.filePublicId) {
      await deleteFromCloudinary(ans.filePublicId).catch(() => {});
    }
  }

  await response.deleteOne();
  await Form.findOneAndUpdate(
    { _id: formId, responseCount: { $gt: 0 } },
    { $inc: { responseCount: -1 } }
  );

  return { message: "Response deleted successfully" };
};
