
const API_BASE = "";

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});

  const csrfToken = document.cookie
    .split("; ")
    .find((row) => row.startsWith("csrftoken="))
    ?.split("=")[1];

  if (csrfToken && !["GET", "HEAD", "OPTIONS"].includes(
    (options.method || "GET").toUpperCase()
  )) {
    headers.set("X-CSRFToken", decodeURIComponent(csrfToken));
  }

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    ...options,
    headers,
  });

  const contentType = response.headers.get("content-type") || "";

  let data;

  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const message =
      typeof data === "string"
        ? data
        : data.detail ||
          data.error ||
          Object.values(data)
            .flat()
            .filter(Boolean)
            .join(" ") ||
          `Request failed (${response.status})`;

    throw new Error(message);
  }

  return data;
}


// --------------------------------------------------
// Authentication
// --------------------------------------------------

export const getCurrentUser = () =>
  request("/api/auth/me/");

export const login = (credentials) =>
  request("/api/auth/login/", {
    method: "POST",
    body: JSON.stringify(credentials),
  });

export const logout = () =>
  request("/api/auth/logout/", {
    method: "POST",
  });

export const register = (userData) =>
  request("/api/auth/register/", {
    method: "POST",
    body: JSON.stringify(userData),
  });


// --------------------------------------------------
// Profile
// --------------------------------------------------

export const getProfile = (username) =>
  request(`/api/profile/${encodeURIComponent(username)}/`);

export const updateProfile = (profileData) =>
  request("/api/profile/update/", {
    method: "PATCH",
    body: profileData instanceof FormData
      ? profileData
      : JSON.stringify(profileData),
  });


// --------------------------------------------------
// Posts and feeds
// --------------------------------------------------

export const getHomeFeed = () =>
  request("/api/posts/feed/");

export const getMyPosts = () =>
  request("/api/posts/mine/");

export const getExploreFeed = (period = "all") =>
  request(
    `/api/posts/explore/?period=${encodeURIComponent(period)}`
  );

export const createPost = (postData) =>
  request("/api/posts/", {
    method: "POST",
    body: JSON.stringify(postData),
  });


// --------------------------------------------------
// Media uploads
// --------------------------------------------------

export const uploadPostMedia = (formData) =>
  request("/api/posts/media/upload/", {
    method: "POST",
    body: formData,
  });

export const getPendingMedia = () =>
  request("/api/posts/media/pending/");

export const publishPendingMedia = (mediaId) =>
  request(`/api/posts/media/${mediaId}/publish/`, {
    method: "POST",
  });


// --------------------------------------------------
// Post interactions
// --------------------------------------------------

export const togglePostLike = (postId) =>
  request(`/api/posts/${postId}/like/`, {
    method: "POST",
  });

export const togglePostBookmark = (postId) =>
  request(`/api/posts/${postId}/bookmark/`, {
    method: "POST",
  });


// --------------------------------------------------
// Comments
// --------------------------------------------------

export const getPostComments = (postId) =>
  request(`/api/posts/${postId}/comments/`);

export const createPostComment = (postId, body) =>
  request(`/api/posts/${postId}/comments/`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });


// --------------------------------------------------
// Reports
// --------------------------------------------------

export const reportPost = (postId, reason, details = "") =>
  request(`/api/posts/${postId}/report/`, {
    method: "POST",
    body: JSON.stringify({ reason, details }),
  });


// --------------------------------------------------
// Communities
// --------------------------------------------------

export const getCommunities = () =>
  request("/api/communities/");

export const createCommunity = (communityData) =>
  request("/api/communities/", {
    method: "POST",
    body: JSON.stringify(communityData),
  });

export const joinCommunity = (communityId) =>
  request(`/api/communities/${communityId}/join/`, {
    method: "POST",
  });

export const leaveCommunity = (communityId) =>
  request(`/api/communities/${communityId}/leave/`, {
    method: "POST",
  });
