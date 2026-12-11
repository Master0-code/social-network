from django.shortcuts import get_object_or_404

from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Post,
    PostBookmark,
    PostComment,
    PostLike,
    PostReport,
)
from .serializers import (
    PostCommentSerializer,
    PostReportSerializer,
)
from .views import visible_posts_for


class PostLikeToggleView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, post_id):
        post = get_object_or_404(
            visible_posts_for(request.user),
            pk=post_id,
        )

        like, created = PostLike.objects.get_or_create(
            post=post,
            user=request.user,
        )

        if not created:
            like.delete()
            liked = False
        else:
            liked = True

        return Response({
            "post_id": post.pk,
            "liked": liked,
            "likes_count": post.like_records.count(),
        })


class PostBookmarkToggleView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, post_id):
        post = get_object_or_404(
            visible_posts_for(request.user),
            pk=post_id,
        )

        bookmark, created = PostBookmark.objects.get_or_create(
            post=post,
            user=request.user,
        )

        if not created:
            bookmark.delete()
            saved = False
        else:
            saved = True

        return Response({
            "post_id": post.pk,
            "saved": saved,
        })


class PostCommentListCreateView(generics.ListCreateAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostCommentSerializer

    def get_post(self):
        return get_object_or_404(
            visible_posts_for(self.request.user),
            pk=self.kwargs["post_id"],
        )

    def get_queryset(self):
        post = self.get_post()

        if post.comments_hidden:
            return PostComment.objects.none()

        return (
            PostComment.objects
            .filter(post=post)
            .select_related("author")
            .order_by("created_at", "id")
        )

    def create(self, request, *args, **kwargs):
        post = self.get_post()

        if post.comments_hidden:
            return Response(
                {"detail": "Comments are turned off for this post."},
                status=status.HTTP_403_FORBIDDEN,
            )

        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        post = self.get_post()

        serializer.save(
            post=post,
            author=self.request.user,
        )


class PostReportCreateView(generics.CreateAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostReportSerializer

    def get_post(self):
        return get_object_or_404(
            visible_posts_for(self.request.user),
            pk=self.kwargs["post_id"],
        )

    def create(self, request, *args, **kwargs):
        post = self.get_post()

        if PostReport.objects.filter(
            post=post,
            reporter=request.user,
        ).exists():
            return Response(
                {"detail": "You have already reported this post."},
                status=status.HTTP_409_CONFLICT,
            )

        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(
            post=self.get_post(),
            reporter=self.request.user,
        )