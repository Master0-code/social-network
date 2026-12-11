import json
import os
import tempfile
from datetime import timedelta
from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .media_validation import inspect_upload
from .models import Community, MediaAsset, Post
from .upload_serializers import MediaAssetSerializer

User = get_user_model()


def inspect_video_compatible(upload):
    """Use a closed temporary file so ffprobe can open it on Windows."""

    if hasattr(upload, "temporary_file_path"):
        return inspect_upload(upload)

    suffix = Path(upload.name).suffix
    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            suffix=suffix,
            delete=False,
        ) as temp_file:
            temp_path = temp_file.name

            for chunk in upload.chunks():
                temp_file.write(chunk)

        upload.seek(0)

        class PathUpload:
            name = upload.name

            def temporary_file_path(self):
                return temp_path

        return inspect_upload(PathUpload())

    finally:
        if temp_path and os.path.exists(temp_path):
            os.unlink(temp_path)


def parse_boolean(value, field_name):
    """Parse boolean values from multipart form data."""

    if isinstance(value, bool):
        return value

    if value is None or value == "":
        return False

    normalized = str(value).strip().lower()

    if normalized in {"true", "1", "yes", "on"}:
        return True

    if normalized in {"false", "0", "no", "off"}:
        return False

    raise ValueError(
        f"{field_name} must be a valid boolean value."
    )


def resolve_tagged_users(raw_value, current_user):
    """Validate usernames supplied by the unified composer."""

    if raw_value is None or raw_value == "":
        return []

    if isinstance(raw_value, str):
        try:
            usernames = json.loads(raw_value)
        except json.JSONDecodeError:
            raise ValueError(
                "Tagged users must be a valid JSON list."
            )
    else:
        usernames = raw_value

    if not isinstance(usernames, list):
        raise ValueError(
            "Tagged users must be a list of usernames."
        )

    users = []
    seen_ids = set()

    for value in usernames:
        if not isinstance(value, str):
            raise ValueError(
                "Each tagged user must be a username string."
            )

        username = value.strip().removeprefix("@").strip()

        if not username:
            continue

        user = User.objects.filter(
            username__iexact=username
        ).first()

        if user is None:
            raise ValueError(
                f"No Orbit user was found with username '{username}'."
            )

        if user.pk == current_user.pk:
            raise ValueError(
                "You cannot tag yourself in your post."
            )

        if user.pk not in seen_ids:
            users.append(user)
            seen_ids.add(user.pk)

    return users


def resolve_post_audience(request):
    """
    Validate audience and community fields from the composer.
    Returns (audience, community) or raises ValueError.
    """

    audience = str(
        request.data.get("audience", Post.Audience.PUBLIC)
    ).strip().lower()

    valid_audiences = {
        choice[0] for choice in Post.Audience.choices
    }

    if audience not in valid_audiences:
        raise ValueError("Select a valid post audience.")

    raw_community_id = request.data.get("community", "")

    if audience == Post.Audience.COMMUNITY:
        if not str(raw_community_id).strip():
            raise ValueError(
                "Select a community for a community-only post."
            )

        try:
            community_id = int(raw_community_id)
        except (TypeError, ValueError):
            raise ValueError("Invalid community selection.")

        community = Community.objects.filter(
            pk=community_id,
            members=request.user,
        ).first()

        if community is None:
            raise ValueError(
                "You must belong to the selected community "
                "to publish a post there."
            )

        return audience, community

    if str(raw_community_id).strip():
        raise ValueError(
            "A community can only be selected for "
            "community-only posts."
        )

    return audience, None


class MediaUploadView(APIView):
    permission_classes = (IsAuthenticated,)
    parser_classes = (MultiPartParser, FormParser)

    def post(self, request):
        files = (
            request.FILES.getlist("files")
            or (
                [request.FILES["file"]]
                if request.FILES.get("file")
                else []
            )
        )

        if not files:
            return Response(
                {"files": ["Select at least one photo or video."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        caption = str(
            request.data.get("text", "") or ""
        ).strip()

        location = str(
            request.data.get("location", "") or ""
        ).strip()

        if len(caption) > 5000 or len(location) > 200:
            return Response(
                {"detail": "Caption or location is too long."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            hide_comments = parse_boolean(
                request.data.get("hide_comments", False),
                "hide_comments",
            )

            hide_like_counts = parse_boolean(
                request.data.get("hide_like_counts", False),
                "hide_like_counts",
            )

            tagged_users = resolve_tagged_users(
                request.data.get("tagged_users", "[]"),
                request.user,
            )

            audience, community = resolve_post_audience(request)

        except ValueError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        inspected = []
        errors = []

        for upload in files:
            try:
                suffix = Path(upload.name).suffix.lower()

                if (
                    suffix in {".mp4", ".mov", ".m4v", ".webm"}
                    and not hasattr(upload, "temporary_file_path")
                ):
                    upload_type, metadata = inspect_video_compatible(
                        upload
                    )
                else:
                    upload_type, metadata = inspect_upload(upload)

                inspected.append(
                    (upload, upload_type, metadata)
                )

            except (ValidationError, OSError) as exc:
                errors.append(f"{upload.name}: {exc}")

        if errors:
            return Response(
                {"files": errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cutoff = timezone.now() - timedelta(minutes=5)

        with transaction.atomic():
            User.objects.select_for_update().get(
                pk=request.user.pk
            )

            recent_count = MediaAsset.objects.filter(
                owner=request.user,
                published_at__gte=cutoff,
                status=MediaAsset.Status.PUBLISHED,
            ).count()

            available_slots = max(0, 3 - recent_count)

            post = Post.objects.create(
                author=request.user,
                body=caption,
                location=location,
                comments_hidden=hide_comments,
                likes_hidden=hide_like_counts,
                audience=audience,
                community=community,
                status=(
                    Post.Status.PUBLISHED
                    if len(inspected) <= available_slots
                    else Post.Status.DRAFT
                ),
            )

            post.tagged_users.set(tagged_users)

            assets = []

            for index, (upload, media_type, metadata) in enumerate(
                inspected
            ):
                queued = index >= available_slots

                asset = MediaAsset.objects.create(
                    owner=request.user,
                    post=post,
                    file=upload,
                    media_type=media_type,
                    video_kind=metadata.get("video_kind", ""),
                    duration_seconds=metadata.get(
                        "duration_seconds"
                    ),
                    width=metadata["width"],
                    height=metadata["height"],
                    status=(
                        MediaAsset.Status.QUEUED
                        if queued
                        else MediaAsset.Status.PUBLISHED
                    ),
                    published_at=(
                        None if queued else timezone.now()
                    ),
                )

                assets.append(asset)

        queued_count = sum(
            item.status == MediaAsset.Status.QUEUED
            for item in assets
        )

        return Response(
            {
                "post_id": post.pk,
                "post_status": post.status,
                "audience": post.audience,
                "community": (
                    post.community.pk
                    if post.community
                    else None
                ),
                "published_count": len(assets) - queued_count,
                "queued_count": queued_count,
                "message": (
                    f"{queued_count} item(s) were saved in Pending Uploads "
                    "because you reached the limit of 3 media items in 5 minutes."
                    if queued_count
                    else "Your post has been published."
                ),
                "media": MediaAssetSerializer(
                    assets,
                    many=True,
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


class MyQueuedMediaView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        items = MediaAsset.objects.filter(
            owner=request.user,
            status=MediaAsset.Status.QUEUED,
        ).select_related("post")

        return Response(
            MediaAssetSerializer(items, many=True).data
        )

    def post(self, request, media_id):
        cutoff = timezone.now() - timedelta(minutes=5)

        with transaction.atomic():
            User.objects.select_for_update().get(
                pk=request.user.pk
            )

            item = (
                MediaAsset.objects.select_for_update()
                .filter(
                    pk=media_id,
                    owner=request.user,
                    status=MediaAsset.Status.QUEUED,
                )
                .select_related("post")
                .first()
            )

            if item is None:
                return Response(
                    {"detail": "Pending media item not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            recent_count = MediaAsset.objects.filter(
                owner=request.user,
                published_at__gte=cutoff,
                status=MediaAsset.Status.PUBLISHED,
            ).count()

            if recent_count >= 3:
                return Response(
                    {
                        "detail": (
                            "Your rolling 5-minute media limit has been "
                            "reached. Try again after an earlier upload "
                            "leaves the window."
                        )
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )

            item.status = MediaAsset.Status.PUBLISHED
            item.published_at = timezone.now()

            item.save(
                update_fields=("status", "published_at")
            )

            has_queued_media = MediaAsset.objects.filter(
                post=item.post,
                status=MediaAsset.Status.QUEUED,
            ).exists()

            if not has_queued_media:
                item.post.status = Post.Status.PUBLISHED
                item.post.save(update_fields=("status",))

        return Response(
            {
                "message": "Your media item is now published.",
                "media": MediaAssetSerializer(item).data,
            }
        )