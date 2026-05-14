import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || "http://localhost:5000/api",
});

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000/api";

API.interceptors.request.use((config) => {
  const isAdminRequest = config.url?.startsWith("/admin");
  const token = isAdminRequest
    ? localStorage.getItem("adminToken")
    : localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export const submitCode = async (code) => {
  return API.post("/review", { code });
};

export const streamCodeReview = async (code) => {
  const token = localStorage.getItem("token");

  return fetch(`${API_BASE_URL}/review/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ code }),
  });
};

export const getReviewHistory = async () => {
  return API.get("/reviews");
};

export const deleteReviewHistory = async (id) => {
  return API.delete(`/reviews/${id}`);
};

export const getServiceHealth = async () => {
  return API.get("/health");
};

export const adminLogin = async (username, password) => {
  return API.post("/admin/login", { username, password });
};

export const getAdminDashboard = async () => {
  return API.get("/admin/dashboard");
};
