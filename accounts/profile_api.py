from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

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
            "followers_count",
            "following_count",
        )
        read_only_fields = (
            "id",
            "username",
            "followers_count",
            "following_count",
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