
from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import (
    Community,
    MediaAsset,
    Post,
    PostBookmark,
    PostComment,
    PostLike,
    PostReport,
)

User = get_user_model()


class TaggedUsernamesField(serializers.Field):
    """Accept usernames from the composer and return usernames in API output."""

    default_error_messages = {
        "not_a_list": "tagged_users must be a list of usernames.",
        "not_a_string": "Each tagged user must be a username string.",
        "unknown_user": "No Orbit user was found with username '{username}'.",
        "self_tag": "You cannot tag yourself in your post.",
    }

    def to_internal_value(self, data):
        if not isinstance(data, list):
            self.fail("not_a_list")

        request = self.context.get("request")
        current_user = getattr(request, "user", None)

        users = []
        seen_ids = set()

        for value in data:
            if not isinstance(value, str):
                self.fail("not_a_string")

            username = value.strip().removeprefix("@").strip()

            if not username:
                continue

            user = User.objects.filter(
                username__iexact=username
            ).first()

            if user is None:
                self.fail("unknown_user", username=username)

            if current_user and user.pk == current_user.pk:
                self.fail("self_tag")

            if user.pk not in seen_ids:
                users.append(user)
                seen_ids.add(user.pk)

        return users

    def to_representation(self, value):
        return [user.username for user in value.all()]


class PostSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    media = serializers.SerializerMethodField()
    text = serializers.CharField(
        source="body",
        max_length=5000,
        required=False,
        allow_blank=True,
    )

    location = serializers.CharField(
        max_length=200,
        required=False,
        allow_blank=True,
        allow_null=True,
    )

    hide_comments = serializers.BooleanField(
        source="comments_hidden",
        required=False,
    )

    hide_like_counts = serializers.BooleanField(
        source="likes_hidden",
        required=False,
    )

    tagged_users = TaggedUsernamesField(required=False)

    audience = serializers.ChoiceField(
        choices=Post.Audience.choices,
        required=False,
    )

    community = serializers.PrimaryKeyRelatedField(
        queryset=Community.objects.all(),
        required=False,
        allow_null=True,
    )

    community_name = serializers.SerializerMethodField()
    likes_count = serializers.SerializerMethodField()
    comments_count = serializers.SerializerMethodField()
    liked = serializers.SerializerMethodField()
    saved = serializers.SerializerMethodField()
    can_delete = serializers.SerializerMethodField()

    class Meta:
        model = Post
        fields = (
            "id",
            "author",
            "text",
            "location",
            "hide_comments",
            "hide_like_counts",
            "tagged_users",
            "audience",
            "community",
            "community_name",
            "created_at",
            "updated_at",
            "media",
            "likes_count",
            "comments_count",
            "liked",
            "saved",
            "can_delete",
        )
        read_only_fields = (
            "id",
            "author",
            "community_name",
            "created_at",
            "updated_at",
            "media",
            "likes_count",
            "comments_count",
            "liked",
            "saved",
            "can_delete",
        )

    def get_author(self, post):
        profile_picture = None

        if post.author.profile_picture:
            profile_picture = post.author.profile_picture.url

        request = self.context.get("request")

        if profile_picture and request:
            profile_picture = request.build_absolute_uri(profile_picture)

        return {
            "id": post.author_id,
            "username": post.author.username,
            "first_name": post.author.first_name,
            "last_name": post.author.last_name,
            "profile_picture": profile_picture,
        }

    def get_media(self, post):
        items = post.media.filter(
            status=MediaAsset.Status.PUBLISHED
        )

        request = self.context.get("request")
        result = []

        for item in items:
            url = item.file.url

            if request:
                url = request.build_absolute_uri(url)

            result.append({
                "id": item.pk,
                "url": url,
                "media_type": item.media_type,
                "video_kind": item.video_kind,
                "duration_seconds": (
                    float(item.duration_seconds)
                    if item.duration_seconds is not None
                    else None
                ),
                "width": item.width,
                "height": item.height,
            })

        return result

    def get_community_name(self, post):
        return post.community.name if post.community_id else None

    def get_likes_count(self, post):
        annotated = getattr(post, "visible_likes_count", None)

        if annotated is not None:
            return annotated

        return PostLike.objects.filter(post=post).count()

    def get_comments_count(self, post):
        annotated = getattr(post, "visible_comments_count", None)

        if annotated is not None:
            return annotated

        return PostComment.objects.filter(post=post).count()

    def get_liked(self, post):
        request = self.context.get("request")
        user = getattr(request, "user", None)

        if not user or not user.is_authenticated:
            return False

        return PostLike.objects.filter(
            post=post,
            user=user,
        ).exists()

    def get_saved(self, post):
        request = self.context.get("request")
        user = getattr(request, "user", None)

        if not user or not user.is_authenticated:
            return False

        return PostBookmark.objects.filter(
            post=post,
            user=user,
        ).exists()

    def get_can_delete(self, post):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return bool(user and user.is_authenticated and post.author_id == user.pk)

    def validate_text(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Post text cannot be empty."
            )

        return value

    def validate_location(self, value):
        return value or ""

    def validate(self, attrs):
        request = self.context.get("request")
        user = getattr(request, "user", None)

        audience = attrs.get(
            "audience",
            self.instance.audience if self.instance else Post.Audience.PUBLIC,
        )

        community = attrs.get(
            "community",
            self.instance.community if self.instance else None,
        )

        if audience == Post.Audience.COMMUNITY:
            if community is None:
                raise serializers.ValidationError({
                    "community": "Select a community for this post."
                })

            if user and user.is_authenticated:
                is_member = community.members.filter(
                    pk=user.pk
                ).exists()

                is_creator = community.creator_id == user.pk

                if not is_member and not is_creator:
                    raise serializers.ValidationError({
                        "community": (
                            "You must join this community before posting."
                        )
                    })

        else:
            attrs["community"] = None

        return attrs

    def create(self, validated_data):
        tagged_users = validated_data.pop("tagged_users", [])

        post = Post.objects.create(
            author=self.context["request"].user,
            **validated_data,
        )

        post.tagged_users.set(tagged_users)

        return post

    def update(self, instance, validated_data):
        tagged_users = validated_data.pop("tagged_users", None)

        instance = super().update(instance, validated_data)

        if tagged_users is not None:
            instance.tagged_users.set(tagged_users)

        return instance


class PostCommentSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    can_delete = serializers.SerializerMethodField()

    class Meta:
        model = PostComment
        fields = (
            "id",
            "author",
            "body",
            "created_at",
            "updated_at",
            "can_delete",
        )
        read_only_fields = (
            "id",
            "author",
            "created_at",
            "updated_at",
            "can_delete",
        )

    def get_author(self, comment):
        return {
            "id": comment.author_id,
            "username": comment.author.username,
        }

    def get_can_delete(self, comment):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return bool(user and user.is_authenticated and comment.author_id == user.pk)

    def validate_body(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "A comment cannot be empty."
            )

        return value


class PostReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = PostReport
        fields = (
            "id",
            "reason",
            "details",
            "evidence_url",
            "status",
            "created_at",
        )
        read_only_fields = (
            "id",
            "status",
            "created_at",
        )

    def validate_details(self, value):
        return value.strip()
