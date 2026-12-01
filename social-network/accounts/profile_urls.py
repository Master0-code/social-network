from django.urls import path

from .profile_api import MyProfileView

urlpatterns = [
    path("me/", MyProfileView.as_view(), name="my-profile"),
]