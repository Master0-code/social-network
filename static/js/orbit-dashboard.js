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
            const mediaItems = Array.isArray(post.media) ? post.media : [];
            const mediaMarkup = mediaItems.map((item) => {
                const url = escapeHtml(item.url || '');
                const dimensions = `${Number(item.width) || 0} × ${Number(item.height) || 0}`;
                if (item.media_type === 'video') {
                    return `<video class="orbit-post-media" controls preload="metadata" playsinline src="${url}" aria-label="${item.video_kind === 'short' ? 'Short-form' : 'Long-form'} video"></video><span class="orbit-media-meta">${escapeHtml(item.video_kind === 'short' ? 'Short-form video' : 'Long-form video')} · ${escapeHtml(dimensions)}</span>`;
                }
                return `<img class="orbit-post-media" src="${url}" alt="Post photo" loading="lazy"><span class="orbit-media-meta">${escapeHtml(dimensions)}</span>`;
            }).join('');
            return `<article class="orbit-post-card"><div class="orbit-post-head"><div class="orbit-post-avatar" aria-hidden="true">${escapeHtml(initials(username))}</div><div class="orbit-post-author"><strong>${escapeHtml(username)}</strong><div class="orbit-post-date">${escapeHtml(dateLabel)}</div></div></div><p class="orbit-post-body">${escapeHtml(body)}</p>${mediaMarkup}${location ? `<span class="orbit-post-location"><span aria-hidden="true">⌖</span>${escapeHtml(location)}</span>` : ''}${tagNames.length ? `<div class="orbit-post-tags"><span aria-hidden="true">＠</span>${tagNames.map(escapeHtml).join(', ')}</div>` : ''}${hideComments || hideLikes ? `<div class="orbit-post-options">${hideComments ? '<span>Comments off</span>' : ''}${hideLikes ? '<span>Like counts hidden</span>' : ''}</div>` : ''}</article>`;
        }).join('');
    };


    const pendingMediaList = document.querySelector('[data-pending-media-list]');
    const refreshPendingMedia = async () => {
        if (!pendingMediaList) return;
        try {
            const items = await request(shell.dataset.pendingMediaUrl);
            if (!items.length) {
                pendingMediaList.innerHTML = '<p class="orbit-media-guidance">No pending media.</p>';
                return;
            }
            pendingMediaList.innerHTML = items.map((item) => {
                const kind = item.media_type === 'video' ? (item.video_kind === 'short' ? 'Short-form video' : 'Long-form video') : 'Photo';
                return `<div class="orbit-pending-item"><span>${escapeHtml(kind)} · ${Number(item.width)} × ${Number(item.height)}</span><button type="button" data-publish-media="${Number(item.id)}">Publish when available</button></div>`;
            }).join('');
        } catch (error) {
            pendingMediaList.textContent = error.message;
        }
    };

    pendingMediaList?.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-publish-media]');
        if (!button) return;
        button.disabled = true;
        try {
            const id = Number(button.dataset.publishMedia);
            await request(`/api/posts/media/${id}/publish/`, {
                method: 'POST',
                headers: { 'X-CSRFToken': csrfToken() },
            });
            await refreshPendingMedia();
            await refreshPosts();
        } catch (error) {
            button.disabled = false;
            window.alert(error.message);
        }
    });
\n    const refreshPosts = async () => {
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
        await refreshPendingMedia();
    };


    // Media composer: the server repeats every validation; browser checks are only previews.
    const mediaDialog = document.querySelector('[data-media-dialog]');
    const mediaForm = document.querySelector('[data-media-upload-form]');
    const mediaInput = document.querySelector('#media-files');
    const mediaPreviews = document.querySelector('[data-media-previews]');
    const mediaMessage = document.querySelector('[data-media-message]');
    const mediaSubmit = document.querySelector('[data-media-submit]');
    const mediaObjectUrls = [];

    const mediaError = (text) => {
        mediaMessage.textContent = text;
        mediaMessage.classList.remove('is-success');
    };

    document.querySelector('[data-open-media-composer]')?.addEventListener('click', () => {
        mediaMessage.textContent = '';
        mediaDialog.showModal();
    });
    document.querySelector('[data-close-media]')?.addEventListener('click', () => mediaDialog.close());

    mediaInput?.addEventListener('change', async () => {
        mediaObjectUrls.forEach(URL.revokeObjectURL);
        mediaObjectUrls.length = 0;
        mediaPreviews.replaceChildren();
        mediaMessage.textContent = '';
        const files = [...mediaInput.files];
        if (!files.length) return;

        for (const file of files) {
            const url = URL.createObjectURL(file);
            mediaObjectUrls.push(url);
            const item = document.createElement('div');
            item.className = 'orbit-media-preview';
            const heading = document.createElement('strong');
            heading.textContent = file.name;
            const detail = document.createElement('span');
            detail.textContent = 'Checking media…';
            detail.dataset.invalid = 'true';
            item.append(heading, detail);
            mediaPreviews.append(item);

            if (file.type.startsWith('image/')) {
                const image = new Image();
                image.onload = () => {
                    const w = image.naturalWidth, h = image.naturalHeight;
                    const valid = w === h ? w <= 1080 : (w > h ? w <= 1920 && h <= 1080 : w <= 1080 && h <= 1920);
                    detail.textContent = valid ? `Photo · ${w} × ${h}` : `Rejected · ${w} × ${h} exceeds 1080p`;
                    detail.dataset.invalid = String(!valid);
                };
                image.onerror = () => { detail.textContent = 'Unreadable image'; detail.dataset.invalid = 'true'; };
                image.src = url;
            } else if (file.type.startsWith('video/')) {
                const video = document.createElement('video');
                video.preload = 'metadata';
                video.onloadedmetadata = () => {
                    const w = video.videoWidth, h = video.videoHeight, duration = video.duration;
                    const kind = duration <= 180 ? 'Short-form' : 'Long-form';
                    const dimensionsValid = w === h ? w <= 1080 : (w > h ? w <= 1920 && h <= 1080 : w <= 1080 && h <= 1920);
                    const valid = duration > 0 && duration <= 3600 && dimensionsValid;
                    detail.textContent = valid ? `${kind} · ${Math.floor(duration / 60)}m ${Math.round(duration % 60)}s · ${w} × ${h}` : `Rejected · maximum 1080p and 1 hour`;
                    detail.dataset.invalid = String(!valid);
                    video.removeAttribute('src');
                    video.load();
                };
                video.onerror = () => { detail.textContent = 'Could not read video metadata'; detail.dataset.invalid = 'true'; };
                video.src = url;
            } else {
                detail.textContent = 'Unsupported file type';
                detail.dataset.invalid = 'true';
            }
        }
    });

    mediaForm?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const files = [...mediaInput.files];
        if (!files.length) { mediaError('Choose at least one photo or video.'); return; }
        if ([...mediaPreviews.querySelectorAll('[data-invalid="true"]')].length) {
            mediaError('One or more selected files exceed Orbit’s supported format, duration, or resolution limits.');
            return;
        }
        const payload = new FormData();
        files.forEach((file) => payload.append('files', file));
        payload.append('text', mediaForm.elements.namedItem('text').value.trim());
        mediaSubmit.disabled = true;
        mediaSubmit.textContent = 'Uploading…';
        mediaMessage.textContent = '';
        try {
            const response = await fetch(shell.dataset.mediaUploadUrl, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'X-CSRFToken': csrfToken() },
                body: payload,
            });
            const data = await response.json();
            if (!response.ok) {
                const detail = data.detail || Object.values(data).flat().join(' ');
                throw new Error(detail || 'Upload failed. Please try again.');
            }
            mediaMessage.textContent = data.message;
            mediaMessage.classList.add('is-success');
            await refreshPosts();
            await refreshPendingMedia();
            mediaForm.reset();
            mediaPreviews.replaceChildren();
            mediaObjectUrls.forEach(URL.revokeObjectURL);
            mediaObjectUrls.length = 0;
            window.setTimeout(() => mediaDialog.close(), 1300);
        } catch (error) {
            mediaError(error.message || 'Upload failed. Please try again.');
        } finally {
            mediaSubmit.disabled = false;
            mediaSubmit.textContent = 'Continue';
        }
    });

    initialize();
})();
