from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import DirectMessage, DirectThread, Notification

User = get_user_model()


class NotificationListView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        notifications = Notification.objects.filter(
            recipient=request.user
        ).select_related("actor", "post")
        return Response([
            {
                "id": item.pk,
                "type": item.type,
                "text": item.text,
                "actor": item.actor.username,
                "post_id": item.post_id,
                "read": item.read_at is not None,
                "created_at": item.created_at,
            }
            for item in notifications
        ])


class NotificationReadView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, notification_id=None):
        notifications = Notification.objects.filter(recipient=request.user)
        if notification_id:
            notifications = notifications.filter(pk=notification_id)
        notifications.filter(read_at__isnull=True).update(read_at=timezone.now())
        return Response({"detail": "Notifications marked as read."})


def thread_for_user(thread, user):
    other = thread.user_high if thread.user_low_id == user.pk else thread.user_low
    return other


def thread_payload(thread, user, include_messages=False):
    other = thread_for_user(thread, user)
    last = thread.messages.order_by("-created_at", "-id").first()
    payload = {
        "id": thread.pk,
        "user": {"id": other.pk, "username": other.username},
        "last_message": last.body if last else "",
        "updated_at": last.created_at if last else thread.created_at,
    }
    if include_messages:
        payload["messages"] = [
            {
                "id": message.pk,
                "sender_id": message.sender_id,
                "text": message.body,
                "created_at": message.created_at,
            }
            for message in thread.messages.all()
        ]
    return payload


class ThreadListCreateView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        threads = (
            DirectThread.objects
            .filter(Q(user_low=request.user) | Q(user_high=request.user))
            .select_related("user_low", "user_high")
            .prefetch_related("messages")
        )
        return Response([thread_payload(thread, request.user) for thread in threads])

    def post(self, request):
        username = str(request.data.get("username", "")).strip()
        if not username:
            return Response({"detail": "A username is required."}, status=400)
        other = get_object_or_404(User, username__iexact=username)
        if other.pk == request.user.pk:
            return Response({"detail": "You cannot message yourself."}, status=400)

        low_id, high_id = sorted((request.user.pk, other.pk))
        try:
            with transaction.atomic():
                thread, _ = DirectThread.objects.get_or_create(
                    user_low_id=low_id,
                    user_high_id=high_id,
                )
        except IntegrityError:
            thread = DirectThread.objects.get(
                user_low_id=low_id,
                user_high_id=high_id,
            )

        body = str(request.data.get("text", "")).strip()
        if body:
            DirectMessage.objects.create(
                thread=thread,
                sender=request.user,
                body=body[:5000],
            )
            Notification.objects.create(
                recipient=other,
                actor=request.user,
                type=Notification.Type.MESSAGE,
                text=f"{request.user.username} sent you a message.",
            )

        thread = (
            DirectThread.objects
            .select_related("user_low", "user_high")
            .prefetch_related("messages")
            .get(pk=thread.pk)
        )
        return Response(
            thread_payload(thread, request.user, include_messages=True),
            status=201,
        )


class ThreadDetailView(APIView):
    permission_classes = (IsAuthenticated,)

    def get_thread(self, request, thread_id):
        return get_object_or_404(
            DirectThread.objects
            .select_related("user_low", "user_high")
            .prefetch_related("messages"),
            pk=thread_id,
        ) if DirectThread.objects.filter(
            pk=thread_id,
        ).filter(
            Q(user_low=request.user) | Q(user_high=request.user)
        ).exists() else get_object_or_404(DirectThread, pk=-1)

    def get(self, request, thread_id):
        thread = self.get_thread(request, thread_id)
        return Response(thread_payload(thread, request.user, include_messages=True))

    def post(self, request, thread_id):
        thread = self.get_thread(request, thread_id)
        body = str(request.data.get("text", "")).strip()
        if not body or len(body) > 5000:
            return Response(
                {"detail": "Enter a message of up to 5000 characters."},
                status=400,
            )
        message = DirectMessage.objects.create(
            thread=thread,
            sender=request.user,
            body=body,
        )
        other = thread_for_user(thread, request.user)
        Notification.objects.create(
            recipient=other,
            actor=request.user,
            type=Notification.Type.MESSAGE,
            text=f"{request.user.username} sent you a message.",
        )
        return Response({
            "id": message.pk,
            "sender_id": message.sender_id,
            "text": message.body,
            "created_at": message.created_at,
        }, status=201)
