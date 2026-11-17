from django.urls import path

from .views import MyPostsView, PostCreateView
from .upload_views import MediaUploadView, MyQueuedMediaView

urlpatterns = [
    path("", PostCreateView.as_view(), name="post-create"),
    path("mine/", MyPostsView.as_view(), name="my-posts"),
    path("media/upload/", MediaUploadView.as_view(), name="media-upload"),
    path("media/pending/", MyQueuedMediaView.as_view(), name="media-pending"),\n    path("media/<int:media_id>/publish/", MyQueuedMediaView.as_view(), name="media-publish"),
]