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
        "content.Community",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="posts",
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
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-created_at", "-id")
        indexes = [
            models.Index(
                fields=("status", "audience", "-created_at"),
                name="post_feed_visibility_idx",
            ),
        ]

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


class PostLike(models.Model):
    post = models.ForeignKey(
        Post,
        on_delete=models.CASCADE,
        related_name="like_records",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="post_likes",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)
        constraints = [
            models.UniqueConstraint(
                fields=("post", "user"),
                name="unique_post_like",
            ),
        ]

    def __str__(self):
        return f"{self.user} liked post {self.post_id}"


class PostBookmark(models.Model):
    post = models.ForeignKey(
        Post,
        on_delete=models.CASCADE,
        related_name="bookmark_records",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="post_bookmarks",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)
        constraints = [
            models.UniqueConstraint(
                fields=("post", "user"),
                name="unique_post_bookmark",
            ),
        ]

    def __str__(self):
        return f"{self.user} bookmarked post {self.post_id}"


class PostComment(models.Model):
    post = models.ForeignKey(
        Post,
        on_delete=models.CASCADE,
        related_name="comment_records",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="post_comments",
    )
    body = models.TextField(max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("created_at", "id")
        indexes = [
            models.Index(
                fields=("post", "created_at"),
                name="post_comment_order_idx",
            ),
        ]

    def __str__(self):
        return f"Comment {self.pk} on post {self.post_id}"


class PostReport(models.Model):
    class Reason(models.TextChoices):
        SPAM = "spam", "Spam"
        HARASSMENT = "harassment", "Harassment or bullying"
        HATE = "hate", "Hate speech"
        VIOLENCE = "violence", "Violence or dangerous content"
        NUDITY = "nudity", "Nudity or sexual content"
        COPYRIGHT = "copyright", "Copyright infringement"
        AI_GENERATED = "ai_generated", "Undisclosed AI-generated content"
        FALSE_INFO = "false_info", "False information"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending review"
        REVIEWED = "reviewed", "Reviewed"
        DISMISSED = "dismissed", "Dismissed"

    post = models.ForeignKey(
        Post,
        on_delete=models.CASCADE,
        related_name="reports",
    )
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="submitted_post_reports",
    )
    reason = models.CharField(
        max_length=20,
        choices=Reason.choices,
    )
    details = models.TextField(max_length=1000, blank=True)
    evidence_url = models.URLField(max_length=2048, blank=True)
    status = models.CharField(
        max_length=12,
        choices=Status.choices,
        default=Status.PENDING,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)
        constraints = [
            models.UniqueConstraint(
                fields=("post", "reporter"),
                name="unique_post_reporter",
            ),
        ]

    def __str__(self):
        return f"Report {self.pk} for post {self.post_id}"


class DirectThread(models.Model):
    user_low = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="direct_threads_low",
    )
    user_high = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="direct_threads_high",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)
        constraints = [
            models.UniqueConstraint(
                fields=("user_low", "user_high"),
                name="unique_direct_thread",
            ),
            models.CheckConstraint(
                condition=~models.Q(user_low=models.F("user_high")),
                name="no_self_direct_thread",
            ),
        ]


class DirectMessage(models.Model):
    thread = models.ForeignKey(
        DirectThread,
        on_delete=models.CASCADE,
        related_name="messages",
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_direct_messages",
    )
    body = models.CharField(max_length=5000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("created_at", "id")


class Notification(models.Model):
    class Type(models.TextChoices):
        LIKE = "like", "Like"
        COMMENT = "comment", "Comment"
        FOLLOW = "follow", "Follow"
        MESSAGE = "message", "Message"

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_notifications",
    )
    type = models.CharField(max_length=12, choices=Type.choices)
    post = models.ForeignKey(
        Post,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    text = models.CharField(max_length=500)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at", "-id")