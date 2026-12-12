from datetime import timedelta

from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone

from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from accounts.models import Follow
from .models import Post
from .serializers import PostSerializer


def visible_posts_for(user):
    """
    Return published posts the user is permitted to see.

    Visibility is enforced here, on the server. Frontend filters are
    never treated as access control.
    """
    followed_author_ids = Follow.objects.filter(
        follower=user
    ).values_list("following_id", flat=True)

    community_ids = user.communities.values_list("id", flat=True)

    return (
        Post.objects
        .filter(status=Post.Status.PUBLISHED)
        .filter(
            Q(author=user)
            | Q(
                audience=Post.Audience.PUBLIC,
                author__is_private=False,
            )
            | Q(
                audience=Post.Audience.PUBLIC,
                author_id__in=followed_author_ids,
            )
            | Q(
                audience=Post.Audience.FOLLOWERS,
                author_id__in=followed_author_ids,
            )
            | Q(
                audience=Post.Audience.COMMUNITY,
                community_id__in=community_ids,
            )
        )
        .select_related("author", "community")
        .prefetch_related(
            "tagged_users",
            "media",
            "comment_records__author",
        )
        .annotate(
            visible_likes_count=Count(
                "like_records",
                distinct=True,
            ),
            visible_comments_count=Count(
                "comment_records",
                distinct=True,
            ),
        )
        .distinct()
        .order_by("-created_at", "-id")
    )


class MyPostsView(generics.ListAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer

    def get_queryset(self):
        return (
            visible_posts_for(self.request.user)
            .filter(author=self.request.user)
        )


class PostCreateView(generics.CreateAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer

    def perform_create(self, serializer):
        from django.contrib.auth import get_user_model
        from django.db import transaction
        cutoff = timezone.now() - timedelta(minutes=5)
        with transaction.atomic():
            UserModel = get_user_model()
            UserModel.objects.select_for_update().get(pk=self.request.user.pk)
            recent_count = Post.objects.filter(
                author=self.request.user,
                created_at__gte=cutoff,
            ).count()
            if recent_count >= 3:
                from rest_framework.exceptions import APIException
                class PostLimit(APIException):
                    status_code = 429
                    default_detail = "You can publish up to 3 posts in any 5-minute period."
                raise PostLimit()
            serializer.save()


class PostDeleteView(generics.DestroyAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer
    lookup_url_kwarg = "post_id"

    def get_queryset(self):
        return Post.objects.filter(author=self.request.user)


class HomeFeedView(generics.ListAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer

    def get_queryset(self):
        return visible_posts_for(self.request.user)


class ExploreFeedView(generics.ListAPIView):
    """
    Discover visible posts from other users.

    Supported period values:
    today, week, month, year, all
    """
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer

    def get_queryset(self):
        queryset = (
            visible_posts_for(self.request.user)
            .exclude(author=self.request.user)
        )

        period = self.request.query_params.get("period", "all")
        now = timezone.now()

        if period == "today":
            queryset = queryset.filter(
                created_at__date=timezone.localdate()
            )
        elif period == "week":
            queryset = queryset.filter(
                created_at__gte=now - timedelta(days=7)
            )
        elif period == "month":
            queryset = queryset.filter(
                created_at__gte=now - timedelta(days=30)
            )
        elif period == "year":
            queryset = queryset.filter(
                created_at__gte=now - timedelta(days=365)
            )

        return queryset