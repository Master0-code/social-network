from django.urls import path

from .views import (
    MyPostsView,
    PostCreateView,
    HomeFeedView,
    ExploreFeedView,
)
from .upload_views import MediaUploadView, MyQueuedMediaView

urlpatterns = [
    path("", PostCreateView.as_view(), name="post-create"),
    path("mine/", MyPostsView.as_view(), name="my-posts"),

    # New feed endpoints
    path("feed/", HomeFeedView.as_view(), name="home-feed"),
    path("explore/", ExploreFeedView.as_view(), name="explore-feed"),

    # Existing media endpoints
    path("media/upload/", MediaUploadView.as_view(), name="media-upload"),
    path("media/pending/", MyQueuedMediaView.as_view(), name="media-pending"),
    path(
        "media/<int:media_id>/publish/",
        MyQueuedMediaView.as_view(),
        name="media-publish",
    ),
]