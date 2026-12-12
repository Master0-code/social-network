from django.urls import path

from .social_views import (
    NotificationListView,
    NotificationReadView,
    ThreadDetailView,
    ThreadListCreateView,
)

urlpatterns = [
    path("notifications/", NotificationListView.as_view(), name="notifications"),
    path("notifications/read/", NotificationReadView.as_view(), name="notifications-read-all"),
    path("notifications/<int:notification_id>/read/", NotificationReadView.as_view(), name="notification-read"),
    path("messages/", ThreadListCreateView.as_view(), name="message-threads"),
    path("messages/<int:thread_id>/", ThreadDetailView.as_view(), name="message-thread"),
]
