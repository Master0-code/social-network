from django.conf import settings
from django.db import models


class Post(models.Model):
    class Status(models.TextChoices):
        PUBLISHED = "published", "Published"
        DRAFT = "draft", "Draft"

    class Audience(models.TextChoices):
        PUBLIC = "public", "Public"
        FOLLOWERS = "followers", "Followers"
        COMMUNITY = "community", "Specific community"

    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="posts",
    )
    body = models.TextField(max_length=5000, blank=True)
    location = models.CharField(max_length=200, blank=True)
    comments_hidden = models.BooleanField(default=False)
    likes_hidden = models.BooleanField(default=False)

    audience = models.CharField(
        max_length=12,
        choices=Audience.choices,
        default=Audience.PUBLIC,
        db_index=True,
    )
    community = models.ForeignKey(
        "Community",
        on_delete=models.SET_NULL,
        related_name="posts",
        null=True,
        blank=True,
    )

    tagged_users = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        blank=True,
        related_name="tagged_in_posts",
    )
    status = models.CharField(
        max_length=12,
        choices=Status.choices,
        default=Status.PUBLISHED,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-created_at", "-id")

    def __str__(self):
        return f"Post {self.pk} by {self.author}"


class MediaAsset(models.Model):
    class MediaType(models.TextChoices):
        PHOTO = "photo", "Photo"
        VIDEO = "video", "Video"

    class VideoKind(models.TextChoices):
        SHORT = "short", "Short-form"
        LONG = "long", "Long-form"

    class Status(models.TextChoices):
        PUBLISHED = "published", "Published"
        QUEUED = "queued", "Pending upload"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="media_assets",
    )
    post = models.ForeignKey(
        Post,
        on_delete=models.CASCADE,
        related_name="media",
    )
    file = models.FileField(upload_to="post_media/%Y/%m/")
    media_type = models.CharField(
        max_length=8,
        choices=MediaType.choices,
    )
    video_kind = models.CharField(
        max_length=8,
        choices=VideoKind.choices,
        blank=True,
    )
    duration_seconds = models.DecimalField(
        max_digits=10,
        decimal_places=3,
        null=True,
        blank=True,
    )
    width = models.PositiveIntegerField()
    height = models.PositiveIntegerField()
    status = models.CharField(
        max_length=12,
        choices=Status.choices,
        default=Status.PUBLISHED,
    )
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("created_at", "id")

    def __str__(self):
        return f"{self.media_type} {self.pk} by {self.owner}"


class Community(models.Model):
    name = models.CharField(max_length=80)
    description = models.CharField(max_length=500, blank=True)
    creator = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="created_communities",
    )
    members = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name="communities",
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at", "-id")

    def __str__(self):
        return self.name
