import axios from "axios";
import api from "./axios";
import { getBackendErrorMessage } from "../utils/errorHandler";

const BASE_URL = `${import.meta.env.VITE_BACKEND_URL}/api/${import.meta.env.VITE_VERSION}`;

const handleError = (error) => {
  const message = getBackendErrorMessage(
    error,
    error?.message || "Something went wrong. Please try again."
  );
  throw new Error(message);
};

/* ================= ADMIN / HR ENDPOINTS ================= */
export const getAllFormsAPI = async () => {
  try {
    return await api.get("/forms");
  } catch (error) {
    handleError(error);
  }
};

export const getFormByIdAPI = async (id) => {
  try {
    return await api.get(`/forms/${id}`);
  } catch (error) {
    handleError(error);
  }
};

export const createFormAPI = async (data) => {
  try {
    return await api.post("/forms", data);
  } catch (error) {
    handleError(error);
  }
};

export const updateFormAPI = async (id, data) => {
  try {
    return await api.put(`/forms/${id}`, data);
  } catch (error) {
    handleError(error);
  }
};

export const toggleFormStatusAPI = async (id) => {
  try {
    return await api.patch(`/forms/${id}/toggle`);
  } catch (error) {
    handleError(error);
  }
};

export const deleteFormAPI = async (id) => {
  try {
    return await api.delete(`/forms/${id}`);
  } catch (error) {
    handleError(error);
  }
};

export const getFormResponsesAPI = async (id) => {
  try {
    return await api.get(`/forms/${id}/responses`);
  } catch (error) {
    handleError(error);
  }
};

export const deleteFormResponseAPI = async (formId, responseId) => {
  try {
    return await api.delete(`/forms/${formId}/responses/${responseId}`);
  } catch (error) {
    handleError(error);
  }
};

/* ================= PUBLIC CLIENT ENDPOINTS (NO CRM AUTH) ================= */
export const getPublicFormAPI = async (slug) => {
  try {
    return await axios.get(`${BASE_URL}/forms/public/${slug}`, {
      timeout: 30000,
    });
  } catch (error) {
    handleError(error);
  }
};

export const checkPublicFormEmailAPI = async (slug, email) => {
  try {
    return await axios.post(
      `${BASE_URL}/forms/public/${slug}/check-email`,
      { email },
      { timeout: 30000 }
    );
  } catch (error) {
    handleError(error);
  }
};

export const submitPublicFormAPI = async (slug, formData, onUploadProgress) => {
  try {
    return await axios.post(`${BASE_URL}/forms/public/${slug}/submit`, formData, {
      timeout: 120000,
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress,
    });
  } catch (error) {
    handleError(error);
  }
};
