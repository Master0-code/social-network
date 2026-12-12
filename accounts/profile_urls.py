from django.urls import path

from .profile_api import (
    FollowToggleView,
    MyProfileView,
    PeopleView,
    PublicProfileView,
)

urlpatterns = [
    path("me/", MyProfileView.as_view(), name="my-profile"),
    path("people/", PeopleView.as_view(), name="profile-people"),
    path("users/<int:user_id>/follow/", FollowToggleView.as_view(), name="profile-follow-toggle"),
    path("<str:username>/", PublicProfileView.as_view(), name="public-profile"),
]