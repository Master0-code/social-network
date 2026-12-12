from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from django.db.models import Q
from django.shortcuts import get_object_or_404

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
        user = get_object_or_404(User, username__iexact=username)
        followers = user.follower_links.count()
        following = user.following_links.count()
        profile_picture = (
            request.build_absolute_uri(user.profile_picture.url)
            if user.profile_picture
            else None
        )
        return Response({
            "id": user.pk,
            "username": user.username,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "bio": user.bio,
            "profile_picture": profile_picture,
            "followers_count": followers,
            "following_count": following,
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
            {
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
            for user in users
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
        return Response({"following": True, "is_following": True})

    def delete(self, request, user_id):
        target = get_object_or_404(User, pk=user_id)
        Follow.objects.filter(
            follower=request.user,
            following=target,
        ).delete()
        return Response({"following": False, "is_following": False})