from rest_framework import serializers

from .models import MediaAsset


class MediaAssetSerializer(serializers.ModelSerializer):
    class Meta:
        model = MediaAsset
        fields = (
            "id", "file", "media_type", "video_kind", "duration_seconds",
            "width", "height", "status", "created_at",
        )
        read_only_fields = fields
