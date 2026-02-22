import axios from "axios";

// Cliente HTTP base para centralizar llamadas al backend.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:4100/api",
  timeout: 8000
});

let backendBlockedUntil = 0;
const BACKEND_RETRY_WINDOW_MS = 20_000;

api.interceptors.request.use((config) => {
  const now = Date.now();
  if (now < backendBlockedUntil) {
    // Evita repetir intentos cuando el backend no esta disponible.
    const error = new Error("BACKEND_UNAVAILABLE_RETRY_LATER");
    return Promise.reject(error);
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isNetworkDown =
      error?.code === "ERR_NETWORK" ||
      error?.message?.includes("Network Error") ||
      error?.message?.includes("ECONNREFUSED");

    if (isNetworkDown) {
      backendBlockedUntil = Date.now() + BACKEND_RETRY_WINDOW_MS;
    }

    return Promise.reject(error);
  }
);
