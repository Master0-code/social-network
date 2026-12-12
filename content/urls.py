from django.urls import path

from .views import (
    MyPostsView,
    PostCreateView,
    HomeFeedView,
    ExploreFeedView,
    PostDeleteView,
)
from .upload_views import MediaUploadView, MyQueuedMediaView
from .interaction_views import (
    PostLikeToggleView,
    PostBookmarkToggleView,
    PostCommentListCreateView,
    PostReportCreateView,
    PostCommentDeleteView,
)

urlpatterns = [
    path("", PostCreateView.as_view(), name="post-create"),
    path("mine/", MyPostsView.as_view(), name="my-posts"),

    path("feed/", HomeFeedView.as_view(), name="home-feed"),
    path("explore/", ExploreFeedView.as_view(), name="explore-feed"),
    path("<int:post_id>/", PostDeleteView.as_view(), name="post-delete"),

    path(
        "<int:post_id>/like/",
        PostLikeToggleView.as_view(),
        name="post-like-toggle",
    ),
    path(
        "<int:post_id>/bookmark/",
        PostBookmarkToggleView.as_view(),
        name="post-bookmark-toggle",
    ),
    path(
        "<int:post_id>/comments/",
        PostCommentListCreateView.as_view(),
        name="post-comments",
    ),
    path(
        "comments/<int:comment_id>/",
        PostCommentDeleteView.as_view(),
        name="post-comment-delete",
    ),
    path(
        "<int:post_id>/report/",
        PostReportCreateView.as_view(),
        name="post-report",
    ),

    path("media/upload/", MediaUploadView.as_view(), name="media-upload"),
    path("media/pending/", MyQueuedMediaView.as_view(), name="media-pending"),
    path(
        "media/<int:media_id>/publish/",
        MyQueuedMediaView.as_view(),
        name="media-publish",
    ),
]