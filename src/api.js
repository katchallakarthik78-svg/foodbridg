const CURRENT_USER_KEY = "fb-current-user";
const LOCAL_USER_KEY = "user";

export const getBaseUrl = () => {
  let url = (process.env.REACT_APP_API_BASE_URL || "").trim();
  if (!url) {
    if (typeof window !== "undefined" && window.location) {
      const hostname = window.location.hostname;
      if (hostname === "localhost" || hostname === "127.0.0.1") {
        return "http://localhost:8000";
      }
      if (hostname.includes("onrender.com")) {
        return `https://${hostname.replace("-frontend", "-backend")}`;
      }
      if (hostname.includes("vercel.app") || hostname.includes("netlify.app")) {
        return "https://foodbridge-backend.onrender.com";
      }
    }
    return "http://localhost:8000";
  }

  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = `https://${url}`;
  }
  return url.replace(/\/+$/, "");
};

const getLocalCurrentUser = () => {
  const raw = localStorage.getItem(CURRENT_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const storeLocalCurrentUser = (user) => {
  if (!user) return null;
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
  localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(user));
  return user;
};

const clearLocalCurrentUser = () => {
  localStorage.removeItem(CURRENT_USER_KEY);
  localStorage.removeItem(LOCAL_USER_KEY);
};

export const normalizeRole = (role) => {
  if (!role) return "Donor";

  const normalized = String(role).trim().toLowerCase();
  if (["donor", "donate", "donation"].includes(normalized)) return "Donor";
  if (["ngo", "receiver", "recipient", "charity", "organization"].includes(normalized)) return "Receiver";
  if (["hero", "volunteer", "food hero", "worker"].includes(normalized)) return "Volunteer";

  return String(role).trim();
};

const request = async (path, options = {}) => {
  const targetUrl = `${getBaseUrl()}${path}`;
  let response;
  try {
    response = await fetch(targetUrl, {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch (err) {
    throw new Error("Unable to connect to server. Please check your internet connection.");
  }

  const contentType = (typeof response?.headers?.get === "function" ? response.headers.get("content-type") : "") || "";
  let data = {};
  if (!contentType || contentType.includes("application/json")) {
    data = await response.json().catch(() => ({}));
  } else {
    // If the server returned HTML (static routing rewrite instead of API response)
    if (!response.ok) {
      throw new Error(`Server returned error (${response.status})`);
    }
    throw new Error("Invalid server response. Please verify backend connection.");
  }

  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
};

export const register = async (userData) => {
  const normalizedUserData = {
    ...userData,
    role: normalizeRole(userData?.role),
  };

  const data = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(normalizedUserData),
  });

  if (!data?.user) {
    throw new Error(data?.error || "Registration failed. No user returned.");
  }

  storeLocalCurrentUser(data.user);
  return data;
};

export const login = async (email, password, role) => {
  const response = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password, role: normalizeRole(role) }),
  });

  if (!response?.user) {
    throw new Error(response?.error || "Invalid email or password.");
  }

  storeLocalCurrentUser(response.user);
  return response;
};

export const loginWithGoogle = async (email, role) => {
  const data = await request("/api/auth/social-login", {
    method: "POST",
    body: JSON.stringify({ email, role: normalizeRole(role), provider: "Google" }),
  });
  storeLocalCurrentUser(data.user);
  return data;
};

export const loginWithFacebook = async (email, role) => {
  const data = await request("/api/auth/social-login", {
    method: "POST",
    body: JSON.stringify({ email, role: normalizeRole(role), provider: "Facebook" }),
  });
  storeLocalCurrentUser(data.user);
  return data;
};

export const logout = async () => {
  try {
    await request("/api/auth/logout", {
      method: "POST",
    });
  } catch (error) {
    console.warn("Logout request failed, clearing local session anyway.", error);
  } finally {
    clearLocalCurrentUser();
  }
};

export const getCurrentUser = () => {
  return getLocalCurrentUser();
};

export const updateProfile = async (updates) => {
  const currentUser = getLocalCurrentUser();
  if (!currentUser) {
    throw new Error("No logged in user.");
  }
  const payload = {
    ...updates,
    email: currentUser.email,
  };
  const data = await request("/api/users/me", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  storeLocalCurrentUser(data.user);
  return data;
};

export const getDonations = async () => {
  try {
    const data = await request("/api/donations");
    return Array.isArray(data?.donations) ? data.donations : [];
  } catch (error) {
    return [];
  }
};

export const addDonation = async (donation) => {
  const currentUser = getLocalCurrentUser();
  const payload = {
    ...donation,
    email: currentUser?.email,
  };
  const data = await request("/api/donations", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.donation;
};

export const updateDonation = async (id, updates) => {
  const data = await request(`/api/donations/${id}`, {
    method: "PUT",
    body: JSON.stringify(updates),
  });
  return data.donation;
};

export const getRequests = async () => {
  try {
    const data = await request("/api/requests");
    return Array.isArray(data?.requests) ? data.requests : [];
  } catch (error) {
    return [];
  }
};

export const addRequest = async (requestBody) => {
  const data = await request("/api/requests", {
    method: "POST",
    body: JSON.stringify(requestBody),
  });
  return data.request;
};

export const updateRequest = async (id, updates) => {
  try {
    const data = await request(`/api/requests/${id}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    });

    if (data?.request) {
      return data.request;
    }
  } catch (error) {
    console.warn("Request update call failed, using local fallback.", error);
  }

  return {
    id,
    ...updates,
  };
};
