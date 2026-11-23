from django.contrib import admin

from .models import MediaAsset, Post


class MediaAssetInline(admin.TabularInline):
    model = MediaAsset
    extra = 0
    readonly_fields = ("media_type", "video_kind", "duration_seconds", "width", "height", "status", "created_at")


@admin.register(Post)
class PostAdmin(admin.ModelAdmin):
    list_display = ("id", "author", "status", "created_at")
    list_filter = ("status", "created_at")
    search_fields = ("body", "author__username")
    inlines = (MediaAssetInline,)


@admin.register(MediaAsset)
class MediaAssetAdmin(admin.ModelAdmin):
    list_display = ("id", "owner", "media_type", "video_kind", "width", "height", "status", "created_at")
    list_filter = ("media_type", "video_kind", "status")
    search_fields = ("owner__username",)
    readonly_fields = ("created_at",)
