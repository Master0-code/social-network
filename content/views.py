from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from accounts.models import Follow
from .models import Post
from .serializers import PostSerializer


class MyPostsView(generics.ListAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer

    def get_queryset(self):
        return (
            Post.objects
            .filter(author=self.request.user, status=Post.Status.PUBLISHED)
            .prefetch_related("tagged_users", "media")
        )


class PostCreateView(generics.CreateAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer


class HomeFeedView(generics.ListAPIView):
    """
    Posts from people the current user follows, including their own posts.
    """
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer

    def get_queryset(self):
        followed_ids = Follow.objects.filter(
            follower=self.request.user
        ).values_list("following_id", flat=True)

        return (
            Post.objects
            .filter(
                author_id__in=list(followed_ids) + [self.request.user.pk],
                status=Post.Status.PUBLISHED,
            )
            .select_related("author")
            .prefetch_related("tagged_users", "media")
            .distinct()
        )


class ExploreFeedView(generics.ListAPIView):
    """
    Random published posts from other users.
    """
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer

    def get_queryset(self):
        return (
            Post.objects
            .filter(status=Post.Status.PUBLISHED)
            .exclude(author=self.request.user)
            .select_related("author")
            .prefetch_related("tagged_users", "media")
            .order_by("?")[:50]
        )