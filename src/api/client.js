import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const ACCESS_TOKEN_KEY = "nexus_access_token";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(ACCESS_TOKEN_KEY);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export function saveAccessToken(token) {
  if (!token || typeof token !== "string") {
    throw new TypeError("A valid access token is required.");
  }

  sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
}

export function clearAccessToken() {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
}

export function hasAccessToken() {
  return Boolean(sessionStorage.getItem(ACCESS_TOKEN_KEY));
}

export async function checkApiHealth() {
  const { data } = await apiClient.get("/health/live");
  return data;
}

export async function fetchModels() {
  const { data } = await apiClient.get("/api/models/");
  return data;
}

export async function login(email, password) {
  const { data } = await apiClient.post("/api/auth/login", { email, password });

  if (data?.access_token) {
    saveAccessToken(data.access_token);
  }

  return data;
}

export async function register(email, password) {
  const { data } = await apiClient.post("/api/auth/register", { email, password });
  return data;
}

export async function verifyEmail(token) {
  const { data } = await apiClient.get("/api/auth/verify-email", {
    params: { token },
  });
  return data;
}

export async function resendVerification(email) {
  const { data } = await apiClient.post("/api/auth/resend-verification", { email });
  return data;
}

export async function getCurrentUser() {
  const { data } = await apiClient.get("/api/auth/me");
  return data;
}

export async function logout() {
  try {
    const { data } = await apiClient.post("/api/auth/logout");
    return data;
  } finally {
    clearAccessToken();
  }
}

export async function createSession(title = "New Conversation") {
  const { data } = await apiClient.post("/api/sessions/", { title });
  return data;
}

export async function fetchSessions(params = {}) {
  const { data } = await apiClient.get("/api/sessions/", { params });
  return data;
}

export async function fetchSession(sessionId) {
  const { data } = await apiClient.get(`/api/sessions/${encodeURIComponent(sessionId)}`);
  return data;
}

export async function updateSession(sessionId, updates) {
  const { data } = await apiClient.patch(
    `/api/sessions/${encodeURIComponent(sessionId)}`,
    updates,
  );
  return data;
}

export async function deleteSession(sessionId) {
  await apiClient.delete(`/api/sessions/${encodeURIComponent(sessionId)}`);
}

export async function sendChat(payload) {
  const { data } = await apiClient.post("/api/chat", payload);
  return data;
}
