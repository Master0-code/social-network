const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  ""
);

function getCookie(name) {
  return (
    document.cookie
      .split("; ")
      .find((cookie) => cookie.startsWith(name + "="))
      ?.split("=")
      .slice(1)
      .join("=") || ""
  );
}

async function request(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});

  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const token = getCookie("csrftoken");

    if (token) {
      headers.set("X-CSRFToken", decodeURIComponent(token));
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail =
      data.detail ||
      Object.values(data).flat().join(" ") ||
      `Request failed (${response.status})`;

    throw new Error(detail);
  }

  return data;
}

export const getMe = () => request("/api/auth/me/");

export async function login(username, password) {
  await request("/api/auth/csrf/");

  return request("/api/auth/login/", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function register(username, email, password) {
  await request("/api/auth/csrf/");

  return request("/api/auth/register/", {
    method: "POST",
    body: JSON.stringify({ username, email, password }),
  });
}

export async function logout() {
  await request("/api/auth/csrf/");

  return request("/api/auth/logout/", {
    method: "POST",
  });
}

export const getHomeFeed = () => request("/api/posts/feed/");
export const getExploreFeed = () => request("/api/posts/explore/");
export const getMyPosts = () => request("/api/posts/mine/");
export const createPost = (post) =>
  request("/api/posts/", {
    method: "POST",
    body: JSON.stringify(post),
  });
export const uploadMedia = (formData) =>
  request("/api/posts/media/upload/", {
    method: "POST",
    body: formData,
  });
export const getCommunities = (search = "") =>
  request(`/api/communities/${search ? `?search=${encodeURIComponent(search)}` : ""}`);
export const createCommunity = (community) =>
  request("/api/communities/", {
    method: "POST",
    body: JSON.stringify(community),
  });
export const joinCommunity = (id) =>
  request(`/api/communities/${id}/join/`, { method: "POST" });
export const leaveCommunity = (id) =>
  request(`/api/communities/${id}/leave/`, { method: "POST" });
