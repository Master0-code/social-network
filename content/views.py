
from django.db.models import Q

from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from .models import Post
from .serializers import PostSerializer


def visible_posts_for(user):
    """
    Return published posts the given user is allowed to see.
    """

    return (
        Post.objects
        .filter(status=Post.Status.PUBLISHED)
        .filter(
            Q(author=user)
            | Q(audience=Post.Audience.PUBLIC)
            | Q(
                audience=Post.Audience.FOLLOWERS,
                author__follower_links__follower=user,
            )
            | Q(
                audience=Post.Audience.COMMUNITY,
                community__members=user,
            )
        )
        .distinct()
        .select_related("author", "community")
        .prefetch_related("tagged_users", "media")
    )


class MyPostsView(generics.ListAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer

    def get_queryset(self): #I cant find a fix for this problem. this is because of pylance... 
        return (
            Post.objects
            .filter(
                author=self.request.user,
                status=Post.Status.PUBLISHED,
            )
            .select_related("author", "community")
            .prefetch_related("tagged_users", "media")
        )


class PostCreateView(generics.CreateAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer


class HomeFeedView(generics.ListAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer

    def get_queryset(self):
        return visible_posts_for(self.request.user)


class ExploreFeedView(generics.ListAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = PostSerializer

    def get_queryset(self):
        return (
            visible_posts_for(self.request.user)
            .exclude(author=self.request.user)
            .order_by("?")[:50]
        )