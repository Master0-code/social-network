(() => {
    const shell = document.querySelector('.orbit-shell');
    if (!shell) return;

    const csrfInput = document.querySelector('input[name="csrfmiddlewaretoken"]');
    const form = document.querySelector('[data-post-form]');
    const textInput = form?.elements.namedItem('text');
    const locationInput = form?.elements.namedItem('location');
    const tagEntry = document.querySelector('#tag-entry');
    const tagList = document.querySelector('[data-tag-list]');
    const postList = document.querySelector('[data-post-list]');
    const message = document.querySelector('[data-form-message]');
    const submitButton = document.querySelector('[data-submit-post]');
    const taggedUsers = new Map();

    const getCookie = (name) => document.cookie.split('; ').find((part) => part.startsWith(`${name}=`))?.split('=').slice(1).join('=');
    const csrfToken = () => csrfInput?.value || decodeURIComponent(getCookie('csrftoken') || '');
    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
    const first = (object, keys, fallback = '') => {
        for (const key of keys) if (object?.[key] !== undefined && object?.[key] !== null) return object[key];
        return fallback;
    };
    const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || '?';

    const request = async (url, options = {}) => {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 15000);
        let response;
        try {
            response = await fetch(url, {
                credentials: 'same-origin',
                ...options,
                signal: controller.signal,
                headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
            });
        } catch (error) {
            if (controller.signal.aborted) throw new Error('The server took too long to respond. Please retry.');
            throw error;
        } finally {
            window.clearTimeout(timeoutId);
        }
        if (!response.ok) {
            let detail = `Request failed (${response.status}).`;
            try {
                const data = await response.json();
                detail = data.detail || Object.values(data).flat().join(' ') || detail;
            } catch { /* Keep the HTTP status message. */ }
            throw new Error(detail);
        }
        if (response.status === 204) return null;
        return response.json();
    };

    const showError = (error) => {
        message.textContent = error.message || 'Something went wrong. Please try again.';
        message.classList.remove('is-success');
    };

    const renderProfile = (profile) => {
        const username = first(profile, ['username', 'name'], 'Your profile');
        document.querySelector('[data-profile-username]').textContent = username;
        document.querySelector('[data-profile-bio]').textContent = first(profile, ['bio', 'about'], 'Add a little about yourself to your profile.');
        document.querySelector('[data-followers-count]').textContent = Number(first(profile, ['followers_count', 'follower_count', 'followers'], 0)).toLocaleString();
        document.querySelector('[data-following-count]').textContent = Number(first(profile, ['following_count', 'followings_count', 'following'], 0)).toLocaleString();
        const avatarUrl = first(profile, ['profile_picture', 'avatar_url', 'avatar'], '');
        const avatar = document.querySelector('[data-profile-avatar]');
        const miniAvatar = document.querySelector('[data-mini-avatar]');
        const mark = initials(username);
        document.querySelector('[data-avatar-initials]').textContent = mark;
        miniAvatar.textContent = mark;
        if (avatarUrl) {
            const image = document.createElement('img');
            image.src = avatarUrl;
            image.alt = `${username}'s profile picture`;
            image.addEventListener('error', () => image.remove(), { once: true });
            avatar.replaceChildren(image);
        }
    };

    const postArray = (payload) => Array.isArray(payload) ? payload : (payload?.results || payload?.posts || payload?.data || []);
    const renderPosts = (payload) => {
        const posts = postArray(payload);
        document.querySelector('[data-post-count]').textContent = `${posts.length} ${posts.length === 1 ? 'post' : 'posts'}`;
        if (!posts.length) {
            postList.innerHTML = '<div class="orbit-empty"><strong>Your story starts here.</strong><span>Share your first update with your Orbit.</span><button type="button" data-focus-composer>Write a post</button></div>';
            return;
        }
        postList.innerHTML = posts.map((post) => {
            const username = first(post.author || post.user || {}, ['username', 'name'], document.querySelector('[data-profile-username]').textContent);
            const body = first(post, ['text', 'body', 'content'], '');
            const location = first(post, ['location', 'place'], '');
            const created = first(post, ['created_at', 'created', 'timestamp'], '');
            const date = created ? new Date(created) : null;
            const dateLabel = date && !Number.isNaN(date.valueOf()) ? date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Recently';
            const tags = first(post, ['tagged_users', 'tags', 'people_tagged'], []);
            const tagNames = Array.isArray(tags) ? tags.map((tag) => typeof tag === 'string' ? tag : first(tag, ['username', 'name'], '')).filter(Boolean) : [];
            const hideComments = Boolean(first(post, ['hide_comments', 'comments_disabled'], false));
            const hideLikes = Boolean(first(post, ['hide_like_counts', 'hide_likes'], false));
            return `<article class="orbit-post-card"><div class="orbit-post-head"><div class="orbit-post-avatar" aria-hidden="true">${escapeHtml(initials(username))}</div><div class="orbit-post-author"><strong>${escapeHtml(username)}</strong><div class="orbit-post-date">${escapeHtml(dateLabel)}</div></div></div><p class="orbit-post-body">${escapeHtml(body)}</p>${location ? `<span class="orbit-post-location"><span aria-hidden="true">⌖</span>${escapeHtml(location)}</span>` : ''}${tagNames.length ? `<div class="orbit-post-tags"><span aria-hidden="true">＠</span>${tagNames.map(escapeHtml).join(', ')}</div>` : ''}${hideComments || hideLikes ? `<div class="orbit-post-options">${hideComments ? '<span>Comments off</span>' : ''}${hideLikes ? '<span>Like counts hidden</span>' : ''}</div>` : ''}</article>`;
        }).join('');
    };

    const refreshPosts = async () => {
        postList.innerHTML = '<div class="orbit-loading"><span class="orbit-spinner" aria-hidden="true"></span> Loading your posts…</div>';
        try { renderPosts(await request(shell.dataset.postsUrl)); }
        catch (error) {
            postList.innerHTML = `<div class="orbit-empty"><strong>We couldn’t load your posts.</strong><span>${escapeHtml(error.message)}</span><button type="button" data-retry-posts>Try again</button></div>`;
        }
    };

    const addTag = () => {
        const name = tagEntry.value.trim().replace(/^@/, '');
        if (!name) return;
        const key = name.toLocaleLowerCase();
        if (!taggedUsers.has(key)) taggedUsers.set(key, name);
        tagEntry.value = '';
        drawTags();
    };

    const drawTags = () => {
        tagList.innerHTML = [...taggedUsers.entries()].map(([key, name]) => `<span class="orbit-tag">@${escapeHtml(name)}<button type="button" data-remove-tag="${escapeHtml(key)}" aria-label="Remove ${escapeHtml(name)}">×</button></span>`).join('');
    };

    document.addEventListener('click', (event) => {
        const focusButton = event.target.closest('[data-focus-composer]');
        if (focusButton) {
            document.querySelector('#post-text').focus();
            document.querySelector('#post-composer').scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        const removeButton = event.target.closest('[data-remove-tag]');
        if (removeButton) { taggedUsers.delete(removeButton.dataset.removeTag); drawTags(); }
        if (event.target.closest('[data-add-tag]')) addTag();
        if (event.target.closest('[data-retry-posts]')) refreshPosts();
    });

    tagEntry?.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') { event.preventDefault(); addTag(); }
    });

    textInput?.addEventListener('input', () => {
        document.querySelector('[data-character-count]').textContent = `${textInput.value.length} / 5000`;
    });

    form?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const text = textInput.value.trim();
        if (!text) { showError(new Error('Write something before you share your post.')); textInput.focus(); return; }
        submitButton.disabled = true;
        submitButton.textContent = 'Sharing…';
        message.textContent = '';
        message.classList.remove('is-success');
        const payload = {
            text,
            location: locationInput.value.trim() || null,
            tagged_users: [...taggedUsers.values()],
            hide_comments: form.elements.namedItem('hide_comments').checked,
            hide_like_counts: form.elements.namedItem('hide_like_counts').checked,
        };
        try {
            await request(shell.dataset.createPostUrl, { method: 'POST', headers: { 'X-CSRFToken': csrfToken() }, body: JSON.stringify(payload) });
            form.reset();
            taggedUsers.clear();
            drawTags();
            document.querySelector('[data-character-count]').textContent = '0 / 5000';
            message.textContent = 'Your post is up in your Orbit.';
            message.classList.add('is-success');
            await refreshPosts();
        } catch (error) { showError(error); }
        finally { submitButton.disabled = false; submitButton.innerHTML = '<span aria-hidden="true">↗</span> Share post'; }
    });

    const initialize = async () => {
        try {
            const profile = await request(shell.dataset.profileUrl);
            renderProfile(profile.profile || profile);
        } catch (error) {
            document.querySelector('[data-profile-username]').textContent = 'Profile unavailable';
            document.querySelector('[data-profile-bio]').textContent = error.message;
            document.querySelector('[data-followers-count]').textContent = '—';
            document.querySelector('[data-following-count]').textContent = '—';
        }
        await refreshPosts();
    };

    initialize();
})();
