from django.contrib.auth import get_user_model
from django.db.models import Q
from django.shortcuts import get_object_or_404

from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Follow

User = get_user_model()


class MyProfileSerializer(serializers.ModelSerializer):
    followers_count = serializers.SerializerMethodField()
    following_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "first_name",
            "last_name",
            "bio",
            "profile_picture",
            "email",
            "is_private",
            "followers_count",
            "following_count",
        )
        read_only_fields = (
            "id",
            "username",
            "followers_count",
            "following_count",
            "email",
            "is_private",
        )

    def get_followers_count(self, user):
        return user.follower_links.count()

    def get_following_count(self, user):
        return user.following_links.count()


def serialize_person(user, request):
    return {
        "id": user.pk,
        "username": user.username,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "bio": user.bio,
        "profile_picture": (
            request.build_absolute_uri(user.profile_picture.url)
            if user.profile_picture
            else None
        ),
        "is_following": Follow.objects.filter(
            follower=request.user,
            following=user,
        ).exists(),
    }


class MyProfileView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        serializer = MyProfileSerializer(
            request.user,
            context={"request": request},
        )
        return Response(serializer.data)

    def patch(self, request):
        serializer = MyProfileSerializer(
            request.user,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class PublicProfileView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request, username):
        user = get_object_or_404(
            User.objects,
            username__iexact=username,
        )

        return Response({
            "id": user.pk,
            "username": user.username,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "bio": user.bio,
            "profile_picture": (
                request.build_absolute_uri(user.profile_picture.url)
                if user.profile_picture
                else None
            ),
            "followers_count": user.follower_links.count(),
            "following_count": user.following_links.count(),
            "is_following": Follow.objects.filter(
                follower=request.user,
                following=user,
            ).exists(),
            "is_private": user.is_private,
        })


class PeopleView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        term = request.query_params.get("search", "").strip()

        users = User.objects.exclude(pk=request.user.pk)

        if term:
            users = users.filter(
                Q(username__icontains=term)
                | Q(first_name__icontains=term)
                | Q(last_name__icontains=term)
                | Q(bio__icontains=term)
            )

        users = users.order_by("username")[:50]

        return Response([
            serialize_person(user, request)
            for user in users
        ])


class FollowersListView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request, username):
        user = get_object_or_404(
            User.objects,
            username__iexact=username,
        )

        followers = User.objects.filter(
            following_links__following=user
        ).order_by("username")

        return Response([
            serialize_person(person, request)
            for person in followers
        ])


class FollowingListView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request, username):
        user = get_object_or_404(
            User.objects,
            username__iexact=username,
        )

        following = User.objects.filter(
            following_links__follower=user
        ).order_by("username")

        return Response([
            serialize_person(person, request)
            for person in following
        ])


class FollowToggleView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, user_id):
        target = get_object_or_404(User, pk=user_id)

        if target.pk == request.user.pk:
            return Response(
                {"detail": "You cannot follow yourself."},
                status=400,
            )

        _, created = Follow.objects.get_or_create(
            follower=request.user,
            following=target,
        )

        if created:
            try:
                from content.models import Notification

                Notification.objects.create(
                    recipient=target,
                    actor=request.user,
                    type=Notification.Type.FOLLOW,
                    text=f"{request.user.username} followed you.",
                )
            except Exception:
                pass

        return Response({
            "following": True,
            "is_following": True,
        })

    def delete(self, request, user_id):
        target = get_object_or_404(User, pk=user_id)

        Follow.objects.filter(
            follower=request.user,
            following=target,
        ).delete()

        return Response({
            "following": False,
            "is_following": False,
        })