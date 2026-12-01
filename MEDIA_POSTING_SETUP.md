# Orbit media posting — development setup

This branch adds the first photo/video posting path to the existing `content` app.

## Supported media

- Photos: JPEG, PNG, WebP, GIF.
- Videos: MP4, MOV, M4V, WebM.
- Landscape: maximum 1920 × 1080.
- Portrait: maximum 1080 × 1920.
- Square: maximum 1080 × 1080.
- Short-form video: duration up to and including 180 seconds.
- Long-form video: more than 180 seconds and up to 3600 seconds.
- 4K and any dimensions above these limits are rejected; Orbit does not transcode or downgrade uploads.

The browser shows a preview and performs an initial check. Django repeats the validation on the server. Do not rely on browser validation for security.

## Windows development prerequisites

Pillow is already in the project's Python requirements. Video duration and dimensions are read using FFmpeg's `ffprobe` executable.

Install FFmpeg on Windows and make sure both commands work in a new PowerShell window:

```powershell
ffmpeg -version
ffprobe -version
```

If `ffprobe` is not on PATH, video uploads will return a clear setup error. Photo uploads do not require FFmpeg.

## Apply database changes

From the project root, with the project's virtual environment active:

```powershell
python manage.py check
python manage.py migrate
python manage.py test content
```

The migration adds a post status and the `MediaAsset` table. It does not delete or reset existing user or post data.

## Upload rate limit and pending media

The server enforces a per-user rolling limit of three published media items in any five-minute window. Extra items are stored as pending media and excluded from the published feed. Users can publish pending items from the dashboard when the rolling window has capacity.

Pending files are already transferred to the development server when the user submits the form; they are not kept only in the browser for a later transfer.

## Storage and production warning

Development uploads use Django's configured `MEDIA_ROOT`. The current development setup is not a production media-delivery architecture. Before a public launch, media must be stored privately and served through an access-controlled delivery layer. Moderation/quarantine is not connected yet, so do not treat this first posting foundation as ready for public user-generated content.

Also configure upload-size limits, storage quotas, malware scanning, cleanup for abandoned drafts, and production-grade storage before deployment.
