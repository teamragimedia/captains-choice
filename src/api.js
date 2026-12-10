import axios from "axios";

const isLocalhost =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

const BASE_URL = isLocalhost
  ? import.meta.env.VITE_SERVER_URL_LOCAL
  : import.meta.env.VITE_SERVER_URL;

if (!BASE_URL) {
  console.error("API URL missing. Check environment variables.");
}

const API_BASE_URL = `${(BASE_URL || "http://localhost:5000").replace(
  /\/+$/,
  "",
)}/api`;

const createAPIClient = (tokenKey = null) => {
  const client = axios.create({
    baseURL: API_BASE_URL,
    timeout: 20000,
    headers: {
      Accept: "application/json",
    },
  });

  if (tokenKey) {
    client.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem(tokenKey);

        config.headers = config.headers || {};

        delete config.headers.Authorization;

        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
      },
      (error) => Promise.reject(error),
    );
  }

  return client;
};

// Customer API
const API = createAPIClient("token");

// Admin API
export const AdminAPI = createAPIClient("adminToken");

// Public API
export const PublicAPI = createAPIClient();

export default API;
