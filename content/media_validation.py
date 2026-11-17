import json
import subprocess
from pathlib import Path

from django.core.exceptions import ValidationError
from PIL import Image, ImageOps, UnidentifiedImageError


MAX_VIDEO_SECONDS = 60 * 60
SHORT_VIDEO_SECONDS = 3 * 60


def validate_dimensions(width, height):
    if width <= 0 or height <= 0:
        raise ValidationError("The media dimensions could not be read.")

    if width == height:
        allowed = width <= 1080
    elif width > height:
        allowed = width <= 1920 and height <= 1080
    else:
        allowed = width <= 1080 and height <= 1920

    if not allowed:
        raise ValidationError(
            "Orbit supports a maximum of 1080p. "
            "Landscape: 1920×1080; portrait: 1080×1920; square: 1080×1080. "
            "Please choose a smaller file. Orbit does not downgrade uploads."
        )


def inspect_image(upload):
    try:
        with Image.open(upload) as image:
            image.verify()
        upload.seek(0)
        with Image.open(upload) as image:
            width, height = ImageOps.exif_transpose(image).size
            image_format = (image.format or "").upper()
    except (UnidentifiedImageError, OSError):
        raise ValidationError("This file is not a supported, readable image.")

    if image_format not in {"JPEG", "PNG", "WEBP", "GIF"}:
        raise ValidationError("Supported image formats are JPEG, PNG, WebP, and GIF.")

    validate_dimensions(width, height)
    upload.seek(0)
    return {"width": width, "height": height, "format": image_format}


def inspect_video(upload):
    """Read video metadata with the system ffprobe executable; no Python ML stack required."""
    if hasattr(upload, "seek"):
        upload.seek(0)
    try:
        result = subprocess.run(
            [
                "ffprobe", "-v", "error", "-select_streams", "v:0",
                "-show_entries", "stream=width,height:format=duration",
                "-of", "json", upload.temporary_file_path(),
            ],
            capture_output=True,
            text=True,
            timeout=20,
            check=True,
        )
        metadata = json.loads(result.stdout)
        stream = metadata["streams"][0]
        duration = float(metadata["format"]["duration"])
        width, height = int(stream["width"]), int(stream["height"])
    except FileNotFoundError:
        raise ValidationError(
            "Video uploads are not enabled on this server yet. Install FFmpeg "
            "(including ffprobe) and restart the application."
        )
    except (subprocess.SubprocessError, KeyError, IndexError, ValueError, json.JSONDecodeError):
        raise ValidationError("Orbit could not read this video. Try a supported MP4 or MOV file.")

    if duration <= 0 or duration > MAX_VIDEO_SECONDS:
        raise ValidationError("Videos must be longer than 0 seconds and no longer than 1 hour.")

    validate_dimensions(width, height)
    return {
        "width": width,
        "height": height,
        "duration_seconds": round(duration, 3),
        "video_kind": "short" if duration <= SHORT_VIDEO_SECONDS else "long",
    }


def inspect_upload(upload):
    suffix = Path(upload.name).suffix.lower()
    if suffix in {".jpg", ".jpeg", ".png", ".webp", ".gif"}:
        return "photo", inspect_image(upload)
    if suffix in {".mp4", ".mov", ".m4v", ".webm"}:
        return "video", inspect_video(upload)
    raise ValidationError("Choose a JPEG, PNG, WebP, GIF, MP4, MOV, M4V, or WebM file.")
