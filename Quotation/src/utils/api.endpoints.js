// api.endpoints.js
import apiClient from "./api.client";

export const adminLoginAPI = (data) => {
  return apiClient.post("/users/login", data);
};

export const getAdminProfileAPI = () => {
  return apiClient.get("/users/me");
};

export const fetchAllServicePrices = () => {
  return apiClient.get("/service-prices");
};

export const fetchServicePricesByCategory = (category) => {
  return apiClient.get(`/service-prices/${category}`);
};

export const generateQuote = (quoteData) => {
  return apiClient.post("/quotation/pdf/generate", quoteData);
};

export const getQuoteById = (id) => {
  return apiClient.get(`/quotation/${id}`);
};

export const updateQuote = (id, quoteData) => {
  return apiClient.put(`/quotation/${id}`, quoteData);
};
