import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1",
  timeout: 10000,
});

// Автоматически добавляем токен к каждому запросу
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Если 401 — разлогиниваем
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("access_token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;

// ── API методы ────────────────────────────────────────────────────────────────

export const authApi = {
  login: (username, password) => {
    const form = new FormData();
    form.append("username", username);
    form.append("password", password);
    return api.post("/auth/login", form);
  },
  me: () => api.get("/auth/me"),
};

export const productsApi = {
  list: (params) => api.get("/products", { params }),
  byBarcode: (barcode) => api.get(`/products/barcode/${barcode}`),
  search: (query) => api.get("/products", { params: { search: query } }),
  create: (data) => api.post("/products", data),
  update: (id, data) => api.patch(`/products/${id}`, data),
  lowStock: () => api.get("/products", { params: { low_stock: true } }),
};

export const salesApi = {
  create: (data) => api.post("/sales", data),
  list: (params) => api.get("/sales", { params }),
  today: () => api.get("/sales/today"),
  get: (id) => api.get(`/sales/${id}`),
  cancel: (id) => api.post(`/sales/${id}/cancel`),
};
