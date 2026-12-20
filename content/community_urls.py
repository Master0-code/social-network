from django.urls import path

from .community_api import (
    CommunityListCreateView,
    CommunityMembershipView,
)

urlpatterns = [
    path(
        "",
        CommunityListCreateView.as_view(),
        name="community-list-create",
    ),
    path(
        "<int:community_id>/<str:action>/",
        CommunityMembershipView.as_view(),
        name="community-membership",
    ),
]