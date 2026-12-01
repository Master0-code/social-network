
(() => {
    "use strict";

    const shell = document.querySelector(".orbit-shell");
    if (!shell) return;

    // --------------------------------------------------
    // Helpers
    // --------------------------------------------------

    const csrf = () => {
        const input = document.querySelector(
            'input[name="csrfmiddlewaretoken"]'
        );

        if (input) return input.value;

        const cookie = document.cookie
            .split("; ")
            .find((item) => item.startsWith("csrftoken="));

        return cookie
            ? decodeURIComponent(cookie.split("=")[1])
            : "";
    };

    const getErrorMessage = (data, fallback) => {
        if (!data) return fallback;

        if (typeof data === "string") return data;

        if (data.detail) {
            return typeof data.detail === "string"
                ? data.detail
                : JSON.stringify(data.detail);
        }

        return Object.entries(data)
            .map(([key, value]) => {
                const message = Array.isArray(value)
                    ? value.join(" ")
                    : typeof value === "string"
                        ? value
                        : JSON.stringify(value);

                return `${key}: ${message}`;
            })
            .join(" ") || fallback;
    };

    const request = async (url, options = {}) => {
        const headers = {
            "X-CSRFToken": csrf(),
            ...(options.headers || {}),
        };

        if (
            options.body &&
            !(options.body instanceof FormData) &&
            !headers["Content-Type"]
        ) {
            headers["Content-Type"] = "application/json";
        }

        const response = await fetch(url, {
            credentials: "same-origin",
            ...options,
            headers,
        });

        let data = null;
        const responseText = await response.text();

        if (responseText) {
            try {
                data = JSON.parse(responseText);
            } catch {
                data = responseText;
            }
        }

        if (!response.ok) {
            throw new Error(
                getErrorMessage(
                    data,
                    `Request failed (${response.status})`
                )
            );
        }

        return data;
    };

    const escapeHTML = (value) =>
        String(value ?? "").replace(/[&<>"']/g, (character) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        })[character]);

    const initials = (name) =>
        String(name || "?")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0] || "")
            .join("")
            .toUpperCase();

    const postsFrom = (data) => {
        if (Array.isArray(data)) return data;
        if (Array.isArray(data?.results)) return data.results;
        if (Array.isArray(data?.media)) return data.media;
        if (Array.isArray(data?.items)) return data.items;
        return [];
    };

    // --------------------------------------------------
    // Dashboard tabs
    // --------------------------------------------------

    const tabNames = {
        home: "Home",
        explore: "Explore",
        profile: "Profile",
        settings: "Settings",
        pending: "Pending uploads",
    };

    const activateTab = (name) => {
        if (!tabNames[name]) return;

        document.querySelectorAll("[data-tab]").forEach((button) => {
            const active = button.dataset.tab === name;

            button.classList.toggle("is-active", active);

            if (active) {
                button.setAttribute("aria-current", "page");
            } else {
                button.removeAttribute("aria-current");
            }
        });

        document.querySelectorAll("[data-panel]").forEach((panel) => {
            const active = panel.dataset.panel === name;

            panel.hidden = !active;
            panel.classList.toggle("is-active", active);
        });

        const heading = document.querySelector("[data-page-title]");
        if (heading) heading.textContent = tabNames[name];

        if (name === "home") loadHome();
        if (name === "explore") loadExplore();
        if (name === "profile") loadProfile();
        if (name === "pending") loadPending();
    };

    document.querySelectorAll("[data-tab]").forEach((button) => {
        button.addEventListener("click", () => {
            activateTab(button.dataset.tab);
        });
    });

    // --------------------------------------------------
    // Post rendering
    // --------------------------------------------------

    const renderFeed = (container, payload) => {
        if (!container) return;

        const posts = postsFrom(payload);

        if (!posts.length) {
            container.innerHTML = `
                <div class="orbit-empty">
                    <strong>Nothing to show yet.</strong>
                    <span>Check back later for new posts.</span>
                </div>
            `;
            return;
        }

        container.innerHTML = posts.map((post) => {
            const author = post.author || {};
            const username = author.username || "Orbit member";
            const body = post.text || post.body || "";
            const location = post.location || "";

            const dateValue = post.created_at
                ? new Date(post.created_at)
                : null;

            const dateLabel =
                dateValue && !Number.isNaN(dateValue.valueOf())
                    ? dateValue.toLocaleString()
                    : "Recently";

            const media = Array.isArray(post.media)
                ? post.media
                : [];

            const mediaHTML = media.map((item) => {
                const mediaURL = escapeHTML(
                    item.file || item.url || ""
                );

                const width = Number(item.width) || 0;
                const height = Number(item.height) || 0;
                const dimensions = `${width} × ${height}`;

                if (item.media_type === "video") {
                    return `
                        <div class="orbit-post-media-wrapper">
                            <video
                                class="orbit-post-media"
                                controls
                                preload="metadata"
                                playsinline
                                src="${mediaURL}">
                            </video>
                            <span class="orbit-media-meta">
                                ${escapeHTML(dimensions)}
                            </span>
                        </div>
                    `;
                }

                return `
                    <div class="orbit-post-media-wrapper">
                        <img
                            class="orbit-post-media"
                            src="${mediaURL}"
                            alt="Post photo"
                            loading="lazy">
                        <span class="orbit-media-meta">
                            ${escapeHTML(dimensions)}
                        </span>
                    </div>
                `;
            }).join("");

            const tags = Array.isArray(post.tagged_users)
                ? post.tagged_users
                : [];

            const tagsHTML = tags.length
                ? `
                    <div class="orbit-post-tags">
                        ${tags.map((tag) => {
                            const tagName = typeof tag === "string"
                                ? tag
                                : tag.username || "";

                            return `@${escapeHTML(tagName)}`;
                        }).join(", ")}
                    </div>
                `
                : "";

            return `
                <article class="orbit-post-card">
                    <div class="orbit-post-head">
                        <div class="orbit-post-avatar">
                            ${escapeHTML(initials(username))}
                        </div>

                        <div class="orbit-post-author">
                            <strong>${escapeHTML(username)}</strong>
                            <div class="orbit-post-date">
                                ${escapeHTML(dateLabel)}
                            </div>
                        </div>
                    </div>

                    ${
                        body
                            ? `<p class="orbit-post-body">${escapeHTML(body)}</p>`
                            : ""
                    }

                    ${mediaHTML}

                    ${
                        location
                            ? `
                                <span class="orbit-post-location">
                                    ${escapeHTML(location)}
                                </span>
                            `
                            : ""
                    }

                    ${tagsHTML}
                </article>
            `;
        }).join("");
    };

    // --------------------------------------------------
    // Home feed
    // --------------------------------------------------

    let homeLoaded = false;
    let homeLoading = false;

    const loadHome = async (force = false) => {
        const container = document.querySelector("[data-home-list]");

        if (!container || homeLoading || (homeLoaded && !force)) {
            return;
        }

        homeLoading = true;
        container.innerHTML =
            '<div class="orbit-loading">Loading your feed…</div>';

        try {
            const data = await request(shell.dataset.homeUrl);

            renderFeed(container, data);
            homeLoaded = true;
        } catch (error) {
            container.innerHTML = `
                <div class="orbit-empty">
                    <strong>Could not load your Home feed.</strong>
                    <span>${escapeHTML(error.message)}</span>
                </div>
            `;
        } finally {
            homeLoading = false;
        }
    };

    // --------------------------------------------------
    // Explore feed
    // --------------------------------------------------

    let exploreLoaded = false;
    let exploreLoading = false;

    const loadExplore = async (force = false) => {
        const container = document.querySelector("[data-explore-list]");

        if (
            !container ||
            exploreLoading ||
            (exploreLoaded && !force)
        ) {
            return;
        }

        exploreLoading = true;
        container.innerHTML =
            '<div class="orbit-loading">Finding posts…</div>';

        try {
            const data = await request(shell.dataset.exploreUrl);

            renderFeed(container, data);
            exploreLoaded = true;
        } catch (error) {
            container.innerHTML = `
                <div class="orbit-empty">
                    <strong>Could not load Explore.</strong>
                    <span>${escapeHTML(error.message)}</span>
                </div>
            `;
        } finally {
            exploreLoading = false;
        }
    };

    document.querySelector("[data-refresh-home]")
        ?.addEventListener("click", () => loadHome(true));

    document.querySelector("[data-refresh-explore]")
        ?.addEventListener("click", () => loadExplore(true));

    // --------------------------------------------------
    // Profile
    // --------------------------------------------------

    let profileLoaded = false;
    let profileLoading = false;

    const loadProfile = async (force = false) => {
        if (profileLoading || (profileLoaded && !force)) return;

        profileLoading = true;

        try {
            const profile = await request(shell.dataset.profileUrl);

            const username = profile.username || "Orbit member";
            const bio = profile.bio || "";

            const usernameElement = document.querySelector(
                "[data-profile-username]"
            );

            const bioElement = document.querySelector(
                "[data-profile-bio]"
            );

            const followersElement = document.querySelector(
                "[data-followers-count]"
            );

            const followingElement = document.querySelector(
                "[data-following-count]"
            );

            const initialsElement = document.querySelector(
                "[data-avatar-initials]"
            );

            if (usernameElement) {
                usernameElement.textContent = username;
            }

            if (bioElement) {
                bioElement.textContent = bio || "No bio added yet.";
            }

            if (followersElement) {
                followersElement.textContent =
                    profile.followers_count ?? 0;
            }

            if (followingElement) {
                followingElement.textContent =
                    profile.following_count ?? 0;
            }

            if (initialsElement) {
                initialsElement.textContent = initials(username);
            }

            const firstName = document.querySelector(
                "#profile-first-name"
            );

            const lastName = document.querySelector(
                "#profile-last-name"
            );

            const bioInput = document.querySelector(
                "#profile-bio-input"
            );

            if (firstName) {
                firstName.value = profile.first_name || "";
            }

            if (lastName) {
                lastName.value = profile.last_name || "";
            }

            if (bioInput) {
                bioInput.value = bio;
            }

            profileLoaded = true;
        } catch (error) {
            const usernameElement = document.querySelector(
                "[data-profile-username]"
            );

            const bioElement = document.querySelector(
                "[data-profile-bio]"
            );

            if (usernameElement) {
                usernameElement.textContent = "Profile unavailable";
            }

            if (bioElement) {
                bioElement.textContent = error.message;
            }
        } finally {
            profileLoading = false;
        }
    };

    const editor = document.querySelector("[data-profile-editor]");

    document.querySelector("[data-edit-profile]")
        ?.addEventListener("click", () => {
            if (editor) editor.hidden = !editor.hidden;
        });

    document.querySelector("[data-cancel-profile-edit]")
        ?.addEventListener("click", () => {
            if (editor) editor.hidden = true;
        });

    document.querySelector("[data-profile-form]")
        ?.addEventListener("submit", async (event) => {
            event.preventDefault();

            const form = event.currentTarget;
            const message = document.querySelector(
                "[data-profile-message]"
            );

            const submit = form.querySelector(
                'button[type="submit"]'
            );

            const payload = {
                first_name: form.elements.first_name.value.trim(),
                last_name: form.elements.last_name.value.trim(),
                bio: form.elements.bio.value.trim(),
            };

            submit.disabled = true;

            if (message) message.textContent = "Saving…";

            try {
                await request(shell.dataset.profileUrl, {
                    method: "PATCH",
                    body: JSON.stringify(payload),
                });

                if (message) {
                    message.textContent = "Profile updated.";
                }

                await loadProfile(true);

                if (editor) editor.hidden = true;
            } catch (error) {
                if (message) message.textContent = error.message;
            } finally {
                submit.disabled = false;
            }
        });

    // --------------------------------------------------
    // Pending uploads
    // --------------------------------------------------

    let pendingLoading = false;

    const loadPending = async () => {
        const container = document.querySelector(
            "[data-pending-media-list]"
        );

        if (!container || pendingLoading) return;

        pendingLoading = true;

        container.innerHTML =
            '<p class="orbit-media-guidance">Loading pending uploads…</p>';

        try {
            const data = await request(shell.dataset.pendingMediaUrl);
            const items = postsFrom(data);

            const count = document.querySelector(
                "[data-pending-count]"
            );

            if (count) count.textContent = items.length;

            if (!items.length) {
                container.innerHTML = `
                    <div class="orbit-empty">
                        <strong>No pending uploads.</strong>
                        <span>Your upload queue is currently empty.</span>
                    </div>
                `;
                return;
            }

            container.innerHTML = items.map((item) => {
                const type = item.media_type === "video"
                    ? (
                        item.video_kind === "short"
                            ? "Short-form video"
                            : "Long-form video"
                    )
                    : "Photo";

                const width = Number(item.width) || 0;
                const height = Number(item.height) || 0;

                return `
                    <article class="orbit-pending-item">
                        <div>
                            <strong>${escapeHTML(type)}</strong>
                            <span>${width} × ${height}</span>
                        </div>

                        <button
                            type="button"
                            data-publish-media="${Number(item.id)}">
                            Publish
                        </button>
                    </article>
                `;
            }).join("");
        } catch (error) {
            container.innerHTML = `
                <div class="orbit-empty">
                    <strong>Could not load pending uploads.</strong>
                    <span>${escapeHTML(error.message)}</span>
                </div>
            `;
        } finally {
            pendingLoading = false;
        }
    };

    document.querySelector("[data-pending-media-list]")
        ?.addEventListener("click", async (event) => {
            const button = event.target.closest(
                "[data-publish-media]"
            );

            if (!button || button.disabled) return;

            const id = Number(button.dataset.publishMedia);

            if (!Number.isInteger(id) || id <= 0) return;

            button.disabled = true;
            button.textContent = "Publishing…";

            try {
                await request(
                    `/api/posts/media/${id}/publish/`,
                    { method: "POST" }
                );

                await loadPending();
                await loadHome(true);
                await loadExplore(true);
            } catch (error) {
                window.alert(error.message);
                button.disabled = false;
                button.textContent = "Publish";
            }
        });

    // --------------------------------------------------
    // Unified post composer
    // --------------------------------------------------

    const mediaDialog = document.querySelector(
        "[data-media-dialog]"
    );

    const mediaForm = document.querySelector(
        "[data-media-upload-form]"
    );

    const mediaFileInput = document.querySelector("#media-files");

    const mediaCaption = document.querySelector("#media-caption");

    const mediaPreviews = document.querySelector(
        "[data-media-previews]"
    );

    const mediaMessage = document.querySelector(
        "[data-media-message]"
    );

    const mediaSubmit = document.querySelector(
        "[data-media-submit]"
    );

    let previewURLs = [];

    const clearMediaPreviews = () => {
        previewURLs.forEach((url) => URL.revokeObjectURL(url));
        previewURLs = [];

        if (mediaPreviews) {
            mediaPreviews.innerHTML = "";
        }
    };

    const showMediaMessage = (message, isError = false) => {
        if (!mediaMessage) return;

        mediaMessage.textContent = message;
        mediaMessage.classList.toggle("is-error", isError);
    };

    // Open composer
    document.querySelectorAll("[data-open-media-composer]")
        .forEach((button) => {
            button.addEventListener("click", () => {
                if (!mediaDialog) {
                    console.error("Orbit composer dialog was not found.");
                    return;
                }

                if (!mediaDialog.open) {
                    mediaDialog.showModal();
                }

                window.setTimeout(() => {
                    mediaCaption?.focus();
                }, 0);
            });
        });

    // Close composer
    document.querySelectorAll("[data-close-media]")
        .forEach((button) => {
            button.addEventListener("click", () => {
                mediaDialog?.close();
            });
        });

    // Close on backdrop click
    mediaDialog?.addEventListener("click", (event) => {
        if (event.target === mediaDialog) {
            mediaDialog.close();
        }
    });

    // Clear previews when the dialog closes
    mediaDialog?.addEventListener("close", () => {
        clearMediaPreviews();
    });

    // Media previews
    mediaFileInput?.addEventListener("change", () => {
        clearMediaPreviews();

        const files = Array.from(mediaFileInput.files || []);

        if (!files.length || !mediaPreviews) return;

        files.forEach((file) => {
            const url = URL.createObjectURL(file);
            previewURLs.push(url);

            const preview = document.createElement("div");
            preview.className = "orbit-media-preview";

            const isVideo = file.type.startsWith("video/");

            const mediaElement = document.createElement(
                isVideo ? "video" : "img"
            );

            mediaElement.className = "orbit-media-preview-content";
            mediaElement.src = url;

            if (isVideo) {
                mediaElement.controls = true;
                mediaElement.muted = true;
                mediaElement.playsInline = true;
            } else {
                mediaElement.alt = file.name;
            }

            const details = document.createElement("span");
            details.className = "orbit-media-preview-name";
            details.textContent = file.name;

            preview.append(mediaElement, details);
            mediaPreviews.appendChild(preview);
        });
    });

    // Submit post
    mediaForm?.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (!mediaForm || !mediaSubmit) return;

        const uploadURL = shell.dataset.mediaUploadUrl;

        if (!uploadURL) {
            showMediaMessage(
                "The media upload endpoint is not configured.",
                true
            );
            return;
        }

        const text = mediaCaption?.value.trim() || "";
        const files = Array.from(mediaFileInput?.files || []);

        if (!text && files.length === 0) {
            showMediaMessage(
                "Write something or select at least one photo or video.",
                true
            );
            return;
        }

        const formData = new FormData(mediaForm);

        // Send both names for compatibility with the current
        // frontend/backend field naming.
        formData.set("text", text);
        formData.set("caption", text);

        // Include optional fields if they are added to the form.
        const locationInput = mediaForm.querySelector(
            '[name="location"]'
        );

        if (locationInput) {
            formData.set("location", locationInput.value.trim());
        }

        const hideCommentsInput = mediaForm.querySelector(
            '[name="hide_comments"]'
        );

        if (hideCommentsInput) {
            formData.set(
                "hide_comments",
                String(hideCommentsInput.checked)
            );
        }

        const hideLikeCountsInput = mediaForm.querySelector(
            '[name="hide_like_counts"]'
        );

        if (hideLikeCountsInput) {
            formData.set(
                "hide_like_counts",
                String(hideLikeCountsInput.checked)
            );
        }

        mediaSubmit.disabled = true;
        mediaSubmit.textContent = "Publishing…";
        showMediaMessage("Uploading your post…");

        try {
            await request(uploadURL, {
                method: "POST",
                body: formData,
            });

            showMediaMessage("Post submitted successfully.");

            mediaForm.reset();
            clearMediaPreviews();

            homeLoaded = false;
            exploreLoaded = false;

            await Promise.all([
                loadPending(),
                loadHome(true),
                loadExplore(true),
            ]);

            mediaDialog?.close();
        } catch (error) {
            showMediaMessage(error.message, true);
        } finally {
            mediaSubmit.disabled = false;
            mediaSubmit.textContent = "Continue";
        }
    });

    // --------------------------------------------------
    // Initial page load
    // --------------------------------------------------

    loadHome();
    loadProfile();
    loadPending();
})();
