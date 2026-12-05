import api from "./axios";

// DASHBOARD
export const getDashboardOverviewAPI = () => api.get("/users/dashboard");

// USERS
export const getAllUsersAPI = () => api.get("/users");

//ALL USERS
export const getAllUsersForAdminAPI = () => api.get("/users/admin/all");

// CREATE USER
export const createUserAPI = (data) => api.post("/users", data);

// PROFILE PHOTO UPLOAD
export const uploadProfilePhotoAPI = (userId, data, config = {}) =>
  api.post(`/users/${userId}/upload-profile-photo`, data, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
    ...config,
  });

// UPDATE USER
export const updateUserAPI = (id, data) => api.put(`/users/${id}`, data);

// INACTIVE (Soft delete)
export const inactiveUserAPI = (id) => api.patch(`/users/${id}/inactive`);

// TERMINATE USER
export const terminateUserAPI = (id, data) =>
  api.patch(`/users/${id}/terminate`, data);

// TOGGLE OFFICE WI-FI RESTRICTION
export const toggleUserWifiRestrictionAPI = (id, requireOfficeWifi) =>
  api.patch(`/users/${id}/wifi-restriction`, { requireOfficeWifi });

// DELETE (Hard delete)
export const deleteUserAPI = (id) => api.delete(`/users/${id}`);

// BIRTHDAYS
export const getEmployeeBirthdaysAPI = () => api.get("/users/birthdays");

// REPORTS
export const downloadAllReportsPDF = (date) =>
  api.get("/reports/download/all", {
    params: { date },
    responseType: "blob",
  });

// LOGS
export const getAllLogsAPI = () => api.get("/logs");

// Quotes
export const getAllQuotesAPI = () => api.get("/quotation");

export const getQuoteByIdAPI = (id) => api.get(`/quotation/${id}`);

export const updateQuoteAPI = (id, data) => api.put(`/quotation/${id}`, data);

export const deleteQuoteAPI = (id) => api.delete(`/quotation/${id}`);

export const getServicePricesAPI = () => api.get("/service-prices");
