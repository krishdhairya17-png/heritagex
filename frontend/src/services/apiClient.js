const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
const TOKEN_KEY = "heritagex-api-token";

export function getApiToken() {
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function setApiToken(token) {
  if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearApiToken() {
  window.sessionStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest(path, { method = "GET", body, token = getApiToken(), signal } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`);
  return payload;
}

export function isApiUnavailable(error) {
  return error instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(error?.message || "");
}

/** Multipart upload (browser sets the boundary, so no Content-Type header). */
export async function apiUpload(path, formData, { token = getApiToken() } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, { method: "POST", headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: formData });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Upload failed (${response.status})`);
  return payload;
}

/** Fetches a protected file with the login token and returns a blob: URL (iframes cannot send the Authorization header). */
export async function apiBlobUrl(path, { token = getApiToken() } = {}) {
  const apiOrigin = API_BASE_URL.replace(/\/api$/, "");
  const fullPath = path.startsWith("http")
    ? path
    : path.startsWith("/api")
    ? `${apiOrigin}${path}`
    : `${API_BASE_URL}${path}`;
  const response = await fetch(fullPath, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!response.ok) { const payload = await response.json().catch(() => ({})); throw new Error(payload.error || `Could not open the file (${response.status})`); }
  return URL.createObjectURL(await response.blob());
}

const apiClient = {
  get: async (path, options = {}) => {
    const data = await apiRequest(path, { ...options, method: "GET" });
    return { data };
  },
  post: async (path, body, options = {}) => {
    const data = await apiRequest(path, { ...options, method: "POST", body });
    return { data };
  },
  put: async (path, body, options = {}) => {
    const data = await apiRequest(path, { ...options, method: "PUT", body });
    return { data };
  },
  delete: async (path, options = {}) => {
    const data = await apiRequest(path, { ...options, method: "DELETE" });
    return { data };
  },
};

export default apiClient;
