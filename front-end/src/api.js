//const API_BASE = "http://localhost:8000";
// For deployment, use:
const API_BASE = "https://kaksa-api.onrender.com";

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});

  const csrfToken = document.cookie
    .split("; ")
    .find((row) => row.startsWith("csrftoken="))
    ?.split("=")[1];

  const method = (options.method || "GET").toUpperCase();

  if (csrfToken && !["GET", "HEAD", "OPTIONS"].includes(method)) {
    headers.set("X-CSRFToken", decodeURIComponent(csrfToken));
  }

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      method,
      headers,
      credentials: "include",
    });
  } catch (error) {
    console.error("Kaksa API connection error:", error);

    throw new Error(
      `Cannot connect to Kaksa API at ${API_BASE}. Check that Django is running and CORS is configured correctly.`
    );
  }

  const contentType = response.headers.get("content-type") || "";
  let data;

  try {
    data = contentType.includes("application/json")
      ? await response.json()
      : await response.text();
  } catch {
    data = "The server returned an unreadable response.";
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

// Authentication
export const getCurrentUser = () => request("/api/auth/me/");
export const getMe = getCurrentUser;

export const login = (credentials) =>
  request("/api/auth/login/", {
    method: "POST",
    body: JSON.stringify(credentials),
  });

export const logout = () =>
  request("/api/auth/logout/", { method: "POST" });

export const register = (userData) =>
  request("/api/auth/register/", {
    method: "POST",
    body: JSON.stringify(userData),
  });

// Profile
export const getProfile = (username) =>
  request(`/api/profile/${encodeURIComponent(username)}/`);

export const updateProfile = (profileData) =>
  request("/api/profile/update/", {
    method: "PATCH",
    body:
      profileData instanceof FormData
        ? profileData
        : JSON.stringify(profileData),
  });

// Posts and feeds
export const getHomeFeed = () => request("/api/posts/feed/");
export const getMyPosts = () => request("/api/posts/mine/");

export const getExploreFeed = (period = "all") =>
  request(`/api/posts/explore/?period=${encodeURIComponent(period)}`);

export const createPost = (postData) =>
  request("/api/posts/", {
    method: "POST",
    body: JSON.stringify(postData),
  });

// Media uploads
export const uploadPostMedia = (formData) =>
  request("/api/posts/media/upload/", {
    method: "POST",
    body: formData,
  });

export const uploadMedia = uploadPostMedia;
export const getPendingMedia = () => request("/api/posts/media/pending/");

export const publishPendingMedia = (mediaId) =>
  request(`/api/posts/media/${mediaId}/publish/`, {
    method: "POST",
  });

// Post interactions
export const togglePostLike = (postId) =>
  request(`/api/posts/${postId}/like/`, { method: "POST" });

export const togglePostBookmark = (postId) =>
  request(`/api/posts/${postId}/bookmark/`, { method: "POST" });

export const deletePost = (postId) =>
  request(`/api/posts/${postId}/`, { method: "DELETE" });

// Comments
export const getPostComments = (postId) =>
  request(`/api/posts/${postId}/comments/`);

export const createPostComment = (postId, body) =>
  request(`/api/posts/${postId}/comments/`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });

export const deletePostComment = (commentId) =>
  request(`/api/posts/comments/${commentId}/`, { method: "DELETE" });

// Reports
export const reportPost = (postId, reason, details = "", evidenceUrl = "") =>
  request(`/api/posts/${postId}/report/`, {
    method: "POST",
    body: JSON.stringify({
      reason,
      details,
      evidence_url: evidenceUrl,
    }),
  });

// Communities
export const getCommunities = () => request("/api/communities/");

export const createCommunity = (communityData) =>
  request("/api/communities/", {
    method: "POST",
    body: JSON.stringify(communityData),
  });

export const joinCommunity = (communityId) =>
  request(`/api/communities/${communityId}/join/`, { method: "POST" });

export const leaveCommunity = (communityId) =>
  request(`/api/communities/${communityId}/leave/`, { method: "POST" });

// People and following
export const getPeople = (search = "") =>
  request(
    `/api/profile/people/${
      search ? `?search=${encodeURIComponent(search)}` : ""
    }`
  );

export const followUser = (userId) =>
  request(`/api/profile/users/${userId}/follow/`, { method: "POST" });

export const unfollowUser = (userId) =>
  request(`/api/profile/users/${userId}/follow/`, { method: "DELETE" });

// Notifications
export const getNotifications = () =>
  request("/api/social/notifications/");

export const markNotificationsRead = (notificationId) =>
  request(
    notificationId
      ? `/api/social/notifications/${notificationId}/read/`
      : "/api/social/notifications/read/",
    { method: "POST" }
  );

// Direct messages
export const getThreads = () => request("/api/social/messages/");

export const createThread = (username, text = "") =>
  request("/api/social/messages/", {
    method: "POST",
    body: JSON.stringify({ username, text }),
  });

export const getThread = (threadId) =>
  request(`/api/social/messages/${threadId}/`);

export const sendThreadMessage = (threadId, text) =>
  request(`/api/social/messages/${threadId}/`, {
    method: "POST",
    body: JSON.stringify({ text }),
  });