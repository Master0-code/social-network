from django.urls import path

from .profile_api import (
    FollowToggleView,
    FollowersListView,
    FollowingListView,
    MyProfileView,
    PeopleView,
    PublicProfileView,
)

urlpatterns = [
    path("me/", MyProfileView.as_view(), name="my-profile"),
    path("people/", PeopleView.as_view(), name="profile-people"),

    path(
        "users/<int:user_id>/follow/",
        FollowToggleView.as_view(),
        name="profile-follow-toggle",
    ),

    path(
        "<str:username>/followers/",
        FollowersListView.as_view(),
        name="profile-followers",
    ),

    path(
        "<str:username>/following/",
        FollowingListView.as_view(),
        name="profile-following",
    ),

    path(
        "<str:username>/",
        PublicProfileView.as_view(),
        name="public-profile",
    ),
]