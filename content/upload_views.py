import os
import tempfile
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ValidationError
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .media_validation import inspect_upload
from .models import MediaAsset, Post
from .upload_serializers import MediaAssetSerializer


def inspect_video_compatible(upload):
    # Use a closed temporary file so ffprobe can open it on Windows as well.
    if hasattr(upload, "temporary_file_path"):
        return inspect_upload(upload)

    suffix = Path(upload.name).suffix
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temp_file:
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

class MediaUploadView(APIView):
    permission_classes = (IsAuthenticated,)
    parser_classes = (MultiPartParser, FormParser)

    def post(self, request):
        files = request.FILES.getlist("files") or ([request.FILES["file"]] if request.FILES.get("file") else [])
        if not files:
            return Response({"files": ["Select at least one photo or video."]}, status=400)

        caption = request.data.get("text", "").strip()
        location = request.data.get("location", "").strip()
        if len(caption) > 5000 or len(location) > 200:
            return Response({"detail": "Caption or location is too long."}, status=400)

        inspected = []
        errors = []
        for upload in files:
            try:
                suffix = Path(upload.name).suffix.lower()
                if suffix in {".mp4", ".mov", ".m4v", ".webm"} and not hasattr(upload, "temporary_file_path"):
                    upload_type, metadata = inspect_video_compatible(upload)
                else:
                    upload_type, metadata = inspect_upload(upload)
                inspected.append((upload, upload_type, metadata))
            except (ValidationError, OSError) as exc:
                errors.append(f"{upload.name}: {exc}")
        if errors:
            return Response({"files": errors}, status=400)

        cutoff = timezone.now() - timedelta(minutes=5)
        with transaction.atomic():
            get_user_model().objects.select_for_update().get(pk=request.user.pk)
            recent_count = MediaAsset.objects.filter(
                owner=request.user,
                created_at__gte=cutoff,
                published_at__gte=cutoff,
                status=MediaAsset.Status.PUBLISHED,
            ).count()
            available_slots = max(0, 3 - recent_count)
            post = Post.objects.create(
                author=request.user,
                body=caption,
                location=location,
                status=Post.Status.PUBLISHED if len(inspected) <= available_slots else Post.Status.DRAFT,
            )
            assets = []
            for index, (upload, media_type, metadata) in enumerate(inspected):
                queued = index >= available_slots
                asset = MediaAsset.objects.create(
                    owner=request.user, post=post, file=upload, media_type=media_type,
                    video_kind=metadata.get("video_kind", ""),
                    duration_seconds=metadata.get("duration_seconds"),
                    width=metadata["width"], height=metadata["height"],
                    status=MediaAsset.Status.QUEUED if queued else MediaAsset.Status.PUBLISHED,
                    published_at=None if queued else timezone.now(),
                )
                assets.append(asset)

        queued_count = sum(item.status == MediaAsset.Status.QUEUED for item in assets)
        return Response({
            "post_id": post.pk,
            "post_status": post.status,
            "published_count": len(assets) - queued_count,
            "queued_count": queued_count,
            "message": (
                f"{queued_count} item(s) were saved in Pending Uploads because you reached "
                "the limit of 3 media items in 5 minutes."
                if queued_count else "Your post has been published."
            ),
            "media": MediaAssetSerializer(assets, many=True).data,
        }, status=status.HTTP_201_CREATED)


class MyQueuedMediaView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        items = MediaAsset.objects.filter(
            owner=request.user,
            status=MediaAsset.Status.QUEUED,
        ).select_related("post")
        return Response(MediaAssetSerializer(items, many=True).data)

    def post(self, request, media_id):
        cutoff = timezone.now() - timedelta(minutes=5)
        with transaction.atomic():
            get_user_model().objects.select_for_update().get(pk=request.user.pk)
            item = MediaAsset.objects.select_for_update().filter(
                pk=media_id,
                owner=request.user,
                status=MediaAsset.Status.QUEUED,
            ).select_related("post").first()
            if item is None:
                return Response({"detail": "Pending media item not found."}, status=404)

            recent_count = MediaAsset.objects.filter(
                owner=request.user,
                created_at__gte=cutoff,
                status=MediaAsset.Status.PUBLISHED,
            ).count()
            if recent_count >= 3:
                return Response({
                    "detail": "Your rolling 5-minute media limit has been reached. Try again after an earlier upload leaves the window."
                }, status=429)

            item.status = MediaAsset.Status.PUBLISHED
            item.published_at = timezone.now()
            item.save(update_fields=("status", "published_at"))
            if not item.post.media.filter(status=MediaAsset.Status.QUEUED).exists():
                item.post.status = Post.Status.PUBLISHED
                item.post.save(update_fields=("status",))

        return Response({
            "message": "Your media item is now published.",
            "media": MediaAssetSerializer(item).data,
        })
