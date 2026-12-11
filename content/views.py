from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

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
    Published posts visible to the signed-in Orbit user, newest first.

    The app has no post visibility field yet, so all published posts are
    currently treated as public until privacy controls are implemented.
    """
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer

    def get_queryset(self):
        return (
            Post.objects
            .filter(status=Post.Status.PUBLISHED)
            .select_related("author")
            .prefetch_related("tagged_users", "media")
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