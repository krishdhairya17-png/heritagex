import { apiRequest } from "@/services/apiClient";

/** IC/TDH (and ADMIN) user provisioning - /api/users. Every call needs the signed-in token. */
export const fetchUserOptions = () => apiRequest("/users/options");
export const fetchUsers = ({ q = "", shop = "", status = "" } = {}) => {
  const p = new URLSearchParams();
  if (q) p.set("q", q); if (shop) p.set("shop", shop); if (status) p.set("status", status);
  return apiRequest(`/users${p.toString() ? `?${p}` : ""}`);
};
export const createUser = (body) => apiRequest("/users", { method: "POST", body });
export const updateUser = (id, body) => apiRequest(`/users/${id}`, { method: "PATCH", body });
export const resetUserPassword = (id) => apiRequest(`/users/${id}/reset-password`, { method: "POST", body: {} });
