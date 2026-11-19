(() => {
    const shell = document.querySelector(".orbit-shell");
    if (!shell) return;

    const csrf = () => {
        const input = document.querySelector(
            'input[name="csrfmiddlewaretoken"]'
        );
        if (input) return input.value;

        const cookie = document.cookie
            .split("; ")
            .find((item) => item.startsWith("csrftoken="));

        return cookie ? decodeURIComponent(cookie.split("=")[1]) : "";
    };

    const request = async (url, options = {}) => {
        const response = await fetch(url, {
            credentials: "same-origin",
            ...options,
            headers: {
                ...(options.body && !(options.body instanceof FormData)
                    ? { "Content-Type": "application/json" }
                    : {}),
                "X-CSRFToken": csrf(),
                ...(options.headers || {}),
            },
        });

        const data = response.status === 204 ? null : await response.json();

        if (!response.ok) {
            throw new Error(
                data?.detail ||
                Object.values(data || {}).flat().join(" ") ||
                `Request failed (${response.status})`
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

    const postsFrom = (data) =>
        Array.isArray(data) ? data : (data?.results || []);

    const tabNames = {
        home: "Home",
        explore: "Explore",
        profile: "Profile",
        settings: "Settings",
        pending: "Pending uploads",
    };

    const activateTab = (name) => {
        document.querySelectorAll("[data-tab]").forEach((button) => {
            const active = button.dataset.tab === name;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-current", active ? "page" : "false");
        });

        document.querySelectorAll("[data-panel]").forEach((panel) => {
            const active = panel.dataset.panel === name;
            panel.hidden = !active;
            panel.classList.toggle("is-active", active);
        });

        const heading = document.querySelector("[data-page-title]");
        if (heading) heading.textContent = tabNames[name] || "Home";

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

    const renderFeed = (container, payload) => {
        if (!container) return;

        const posts = postsFrom(payload);

        if (!posts.length) {
            container.innerHTML = `
                <div class="orbit-empty">
                    <strong>Nothing to show yet.</strong>
                    <span>Check back later for new posts.</span>
                </div>`;
            return;
        }

        container.innerHTML = posts.map((post) => {
            const author = post.author || {};
            const username = author.username || "Orbit member";
            const body = post.text || "";
            const location = post.location || "";
            const dateValue = post.created_at
                ? new Date(post.created_at)
                : null;

            const dateLabel = dateValue &&
                !Number.isNaN(dateValue.valueOf())
                ? dateValue.toLocaleString()
                : "Recently";

            const media = Array.isArray(post.media) ? post.media : [];

            const mediaHTML = media.map((item) => {
                const url = escapeHTML(item.file || item.url || "");
                const dimensions =
                    `${Number(item.width) || 0} × ${Number(item.height) || 0}`;

                if (item.media_type === "video") {
                    return `
                        <video class="orbit-post-media"
                               controls preload="metadata"
                               playsinline src="${url}"></video>
                        <span class="orbit-media-meta">
                            ${escapeHTML(dimensions)}
                        </span>`;
                }

                return `
                    <img class="orbit-post-media"
                         src="${url}" alt="Post photo" loading="lazy">
                    <span class="orbit-media-meta">
                        ${escapeHTML(dimensions)}
                    </span>`;
            }).join("");

            const tags = Array.isArray(post.tagged_users)
                ? post.tagged_users
                : [];

            const tagsHTML = tags.length
                ? `<div class="orbit-post-tags">
                    @${tags.map((tag) =>
                        escapeHTML(typeof tag === "string"
                            ? tag
                            : tag.username || "")
                    ).join(", @")}
                   </div>`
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

                    ${body
                        ? `<p class="orbit-post-body">${escapeHTML(body)}</p>`
                        : ""}

                    ${mediaHTML}

                    ${location
                        ? `<span class="orbit-post-location">
                            ⌖ ${escapeHTML(location)}
                           </span>`
                        : ""}

                    ${tagsHTML}
                </article>`;
        }).join("");
    };

    let homeLoaded = false;
    let exploreLoaded = false;

    const loadHome = async (force = false) => {
        const container = document.querySelector("[data-home-list]");
        if (!container || (homeLoaded && !force)) return;

        container.innerHTML = '<div class="orbit-loading">Loading your feed…</div>';

        try {
            const data = await request(shell.dataset.homeUrl);
            renderFeed(container, data);
            homeLoaded = true;
        } catch (error) {
            container.innerHTML = `
                <div class="orbit-empty">
                    <strong>Could not load your Home feed.</strong>
                    <span>${escapeHTML(error.message)}</span>
                </div>`;
        }
    };

    const loadExplore = async (force = false) => {
        const container = document.querySelector("[data-explore-list]");
        if (!container || (exploreLoaded && !force)) return;

        container.innerHTML = '<div class="orbit-loading">Finding posts…</div>';

        try {
            const data = await request(shell.dataset.exploreUrl);
            renderFeed(container, data);
            exploreLoaded = true;
        } catch (error) {
            container.innerHTML = `
                <div class="orbit-empty">
                    <strong>Could not load Explore.</strong>
                    <span>${escapeHTML(error.message)}</span>
                </div>`;
        }
    };

    document.querySelector("[data-refresh-home]")
        ?.addEventListener("click", () => loadHome(true));

    document.querySelector("[data-refresh-explore]")
        ?.addEventListener("click", () => loadExplore(true));

    // Profile details and profile editor
    let profileLoaded = false;

    const loadProfile = async (force = false) => {
        if (profileLoaded && !force) return;

        try {
            const profile = await request(shell.dataset.profileUrl);

            const username = profile.username || "Orbit member";
            const bio = profile.bio || "";

            document.querySelector("[data-profile-username]").textContent =
                username;

            document.querySelector("[data-profile-bio]").textContent =
                bio || "No bio added yet.";

            document.querySelector("[data-followers-count]").textContent =
                profile.followers_count ?? 0;

            document.querySelector("[data-following-count]").textContent =
                profile.following_count ?? 0;

            document.querySelector("[data-avatar-initials]").textContent =
                initials(username);

            const firstName = document.querySelector(
                "#profile-first-name"
            );
            const lastName = document.querySelector(
                "#profile-last-name"
            );
            const bioInput = document.querySelector("#profile-bio-input");

            if (firstName) firstName.value = profile.first_name || "";
            if (lastName) lastName.value = profile.last_name || "";
            if (bioInput) bioInput.value = bio;

            profileLoaded = true;
        } catch (error) {
            document.querySelector("[data-profile-username]").textContent =
                "Profile unavailable";
            document.querySelector("[data-profile-bio]").textContent =
                error.message;
        }
    };

    const editor = document.querySelector("[data-profile-editor]");

    document.querySelector("[data-edit-profile]")
        ?.addEventListener("click", () => {
            editor.hidden = !editor.hidden;
        });

    document.querySelector("[data-cancel-profile-edit]")
        ?.addEventListener("click", () => {
            editor.hidden = true;
        });

    document.querySelector("[data-profile-form]")
        ?.addEventListener("submit", async (event) => {
            event.preventDefault();

            const form = event.currentTarget;
            const message = document.querySelector("[data-profile-message]");
            const submit = form.querySelector('button[type="submit"]');

            const payload = {
                first_name: form.elements.first_name.value.trim(),
                last_name: form.elements.last_name.value.trim(),
                bio: form.elements.bio.value.trim(),
            };

            submit.disabled = true;
            message.textContent = "Saving…";

            try {
                await request(shell.dataset.profileUrl, {
                    method: "PATCH",
                    body: JSON.stringify(payload),
                });

                message.textContent = "Profile updated.";
                await loadProfile(true);
                editor.hidden = true;
            } catch (error) {
                message.textContent = error.message;
            } finally {
                submit.disabled = false;
            }
        });

    // Pending uploads
    const loadPending = async () => {
        const container = document.querySelector("[data-pending-media-list]");
        if (!container) return;

        container.innerHTML =
            '<p class="orbit-media-guidance">Loading pending uploads…</p>';

        try {
            const data = await request(shell.dataset.pendingMediaUrl);
            const items = postsFrom(data);

            const count = document.querySelector("[data-pending-count]");
            if (count) count.textContent = items.length;

            if (!items.length) {
                container.innerHTML = `
                    <div class="orbit-empty">
                        <strong>No pending uploads.</strong>
                        <span>Your upload queue is currently empty.</span>
                    </div>`;
                return;
            }

            container.innerHTML = items.map((item) => {
                const type = item.media_type === "video"
                    ? (item.video_kind === "short"
                        ? "Short-form video"
                        : "Long-form video")
                    : "Photo";

                return `
                    <article class="orbit-pending-item">
                        <div>
                            <strong>${escapeHTML(type)}</strong>
                            <span>
                                ${Number(item.width)} × ${Number(item.height)}
                            </span>
                        </div>
                        <button type="button"
                                data-publish-media="${Number(item.id)}">
                            Publish
                        </button>
                    </article>`;
            }).join("");
        } catch (error) {
            container.textContent = error.message;
        }
    };

    document.querySelector("[data-pending-media-list]")
        ?.addEventListener("click", async (event) => {
            const button = event.target.closest("[data-publish-media]");
            if (!button) return;

            const id = Number(button.dataset.publishMedia);
            button.disabled = true;

            try {
                await request(
                    `/api/posts/media/${id}/publish/`,
                    { method: "POST" }
                );

                await loadPending();
                await loadHome(true);
            } catch (error) {
                window.alert(error.message);
                button.disabled = false;
            }
        });

    // Refresh pending count after the existing media uploader completes.
    document.querySelector("[data-media-upload-form]")
        ?.addEventListener("submit", () => {
            window.setTimeout(loadPending, 1800);
        });

    // Initial page load
    loadHome();
    loadProfile();
    loadPending();
})();

