from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Community, MediaAsset, Post

User = get_user_model()


class TaggedUsernamesField(serializers.Field):
    """Accept username strings from the composer and return username strings."""

    default_error_messages = {
        "not_a_list": "tagged_users must be a list of usernames.",
        "not_a_string": "Each tagged user must be a username string.",
        "unknown_user": "No Orbit user was found with username '{username}'.",
        "self_tag": "You cannot tag yourself in your post.",
    }

    def to_internal_value(self, data):
        if not isinstance(data, list):
            self.fail("not_a_list")

        users = []
        seen_ids = set()
        current_user = self.context["request"].user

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

            if user.pk == current_user.pk:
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
    text = serializers.CharField(source="body", max_length=5000)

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

    community = serializers.PrimaryKeyRelatedField(
        queryset=Community.objects.all(),
        required=False,
        allow_null=True,
    )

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
            "created_at",
            "updated_at",
            "media",
        )
        read_only_fields = (
            "id",
            "author",
            "created_at",
            "updated_at",
            "media",
        )

    def get_media(self, post):
        return [
            {
                "id": item.pk,
                "url": item.file.url,
                "media_type": item.media_type,
                "video_kind": item.video_kind,
                "duration_seconds": (
                    float(item.duration_seconds)
                    if item.duration_seconds is not None
                    else None
                ),
                "width": item.width,
                "height": item.height,
            }
            for item in post.media.filter(
                status=MediaAsset.Status.PUBLISHED
            )
        ]

    def get_author(self, post):
        return {
            "id": post.author_id,
            "username": post.author.username,
        }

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
        audience = attrs.get(
            "audience",
            Post.Audience.PUBLIC,
        )
        community = attrs.get("community")

        if audience == Post.Audience.COMMUNITY:
            if community is None:
                raise serializers.ValidationError({
                    "community": (
                        "Select a community for a community-only post."
                    )
                })

            if not community.members.filter(
                pk=self.context["request"].user.pk
            ).exists():
                raise serializers.ValidationError({
                    "community": (
                        "You must be a member of this community "
                        "to publish a post there."
                    )
                })

        elif community is not None:
            raise serializers.ValidationError({
                "community": (
                    "A community can only be selected for "
                    "community-only posts."
                )
            })

        return attrs

    def create(self, validated_data):
        tagged_users = validated_data.pop("tagged_users", [])

        post = Post.objects.create(
            author=self.context["request"].user,
            **validated_data,
        )

        post.tagged_users.set(tagged_users)
        return post
