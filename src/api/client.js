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
  // Render's free instance may need time to wake after inactivity.
  // Allow session restoration to outlast the cold-start delay.
  const { data } = await apiClient.get("/api/auth/me", { timeout: 90000 });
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

export async function fetchMyUsage() {
  const { data } = await apiClient.get("/api/usage/me");
  return data;
}

export async function fetchAdminUsage() {
  const { data } = await apiClient.get("/api/usage/admin");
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


export async function streamChat(payload, handlers = {}) {
  const token = sessionStorage.getItem(ACCESS_TOKEN_KEY);

  if (!token) {
    throw new Error("Sign in to Nexus AI before sending a message.");
  }

  const response = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    signal: handlers.signal,
  });

  if (!response.ok) {
    let message = `Chat request failed with status ${response.status}.`;

    try {
      const errorData = await response.json();
      const detail = errorData?.detail;
      if (Array.isArray(detail)) {
        message = detail.map((item) => item.msg).filter(Boolean).join(" ");
      } else if (typeof detail === "string") {
        message = detail;
      } else if (typeof errorData?.message === "string") {
        message = errorData.message;
      }
    } catch {
      // Keep the HTTP status message when the response is not JSON.
    }

    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  if (!response.body) {
    throw new Error("The server did not provide a streaming response.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalMetrics = null;
  let streamError = null;
  let finished = false;

  function processEventBlock(block) {
    const dataLines = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart());

    if (dataLines.length === 0) return;

    const data = dataLines.join("\n");
    if (data === "[DONE]") {
      finished = true;
      return;
    }

    let event;
    try {
      event = JSON.parse(data);
    } catch {
      return;
    }

    if (event.type === "content" && typeof event.content === "string") {
      handlers.onContent?.(event.content, event);
    } else if (event.type === "metrics") {
      finalMetrics = event;
      handlers.onMetrics?.(event);
    } else if (event.type === "error") {
      streamError = new Error(
        event.message || event.error || "The model could not complete this response.",
      );
      handlers.onError?.(streamError, event);
    } else {
      handlers.onEvent?.(event);
    }
  }

  try {
    while (!finished) {
      const { value, done } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      let boundary = /\r?\n\r?\n/.exec(buffer);

      while (boundary) {
        const block = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        processEventBlock(block);
        boundary = /\r?\n\r?\n/.exec(buffer);

        if (finished) break;
      }
    }

    buffer += decoder.decode();

    if (!finished && buffer.trim()) {
      processEventBlock(buffer);
    }
  } finally {
    reader.releaseLock();
  }

  if (streamError) throw streamError;

  if (!finished) {
    throw new Error(
      "The chat stream closed before completion. Please retry your message.",
    );
  }

  return { metrics: finalMetrics };
}
