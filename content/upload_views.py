from datetime import timedelta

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


class MediaUploadView(APIView):
    permission_classes = (IsAuthenticated,)
    parser_classes = (MultiPartParser, FormParser)

    def post(self, request):
        files = request.FILES.getlist("files")
        if not files and request.FILES.get("file"):
            files = [request.FILES["file"]]
        if not files:
            return Response(
                {"files": ["Select at least one photo or video."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        caption = request.data.get("text", "").strip()
        location = request.data.get("location", "").strip()
        if len(caption) > 5000:
            return Response({"text": ["Caption must be 5000 characters or fewer."]},
                            status=status.HTTP_400_BAD_REQUEST)

        inspected = []
        errors = []
        for upload in files:
            try:
                media_type, metadata = inspect_upload(upload)
                inspected.append((upload, media_type, metadata))
            except Exception as exc:
                errors.append(f"{upload.name}: {exc}")

        if errors:
            return Response({"files": errors}, status=status.HTTP_400_BAD_REQUEST)

        cutoff = timezone.now() - timedelta(minutes=5)
        with transaction.atomic():
            recent_count = MediaAsset.objects.filter(
                owner=request.user,
                created_at__gte=cutoff,
                status__in=(MediaAsset.Status.PUBLISHED, MediaAsset.Status.QUEUED),
            ).count()
            remaining = max(0, 3 - recent_count)

            post_status = Post.Status.PUBLISHED if len(inspected) <= remaining else Post.Status.DRAFT
            post = Post.objects.create(
                author=request.user,
                body=caption,
                location=location,
                status=post_status,
            )

            created_assets = []
            for index, (upload, media_type, metadata) in enumerate(inspected):
                queued = index >= remaining
                asset = MediaAsset.objects.create(
                    owner=request.user,
                    post=post,
                    file=upload,
                    media_type=media_type,
                    video_kind=metadata.get("video_kind", ""),
                    duration_seconds=metadata.get("duration_seconds"),
                    width=metadata["width"],
                    height=metadata["height"],
                    status=MediaAsset.Status.QUEUED if queued else MediaAsset.Status.PUBLISHED,
                )
                created_assets.append(asset)

        return Response(
            {
                "post_id": post.pk,
                "post_status": post.status,
                "message": (
                    "Your post is published."
                    if post.status == Post.Status.PUBLISHED
                    else "Your media has been saved in Pending Uploads. It can be published after your 5-minute upload window allows it."
                ),
                "media": MediaAssetSerializer(created_assets, many=True, context={"request": request}).data,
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
        return Response(MediaAssetSerializer(items, many=True, context={"request": request}).data)
