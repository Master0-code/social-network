from django.urls import path

from .views import MyPostsView, PostCreateView

urlpatterns = [
    path("", PostCreateView.as_view(), name="post-create"),
    path("mine/", MyPostsView.as_view(), name="my-posts"),
]