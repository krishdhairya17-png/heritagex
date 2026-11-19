import { apiRequest, setApiToken } from "@/services/apiClient";

export const fetchMyAccount = () => apiRequest("/account/me");
export const requestPasswordOtp = () => apiRequest("/account/password/otp", { method: "POST", body: {} });
export async function changePassword(otp, new_password) {
  const res = await apiRequest("/account/password/change", { method: "POST", body: { otp, new_password } });
  if (res.token) setApiToken(res.token); // this session continues; every other one is signed out by the server
  return res;
}
export const saveMyPhone = (phone) => apiRequest("/account/profile", { method: "PATCH", body: { phone } });

// Section preferences
export const fetchPreferences = () => apiRequest("/account/preferences");
export const savePreferences = (preferences) => apiRequest("/account/preferences", { method: "PUT", body: preferences });

// Signature management
export const fetchMySignature = () => apiRequest("/account/signature");

export async function previewSignature(formData) {
  const token = window.sessionStorage.getItem("heritagex-api-token");
  const res = await fetch("/api/account/signature/preview", {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function saveSignature(formData) {
  const token = window.sessionStorage.getItem("heritagex-api-token");
  const res = await fetch("/api/account/signature", {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const removeSignature = (password) => apiRequest("/account/signature", { method: "DELETE", body: { password } });
export const revokeSignature = (signature_id, reason) => apiRequest("/account/signature/revoke", { method: "POST", body: { signature_id, reason } });
