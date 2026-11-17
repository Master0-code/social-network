# Generated for Orbit's initial media-posting foundation.
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("content", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AlterField(
            model_name="post",
            name="body",
            field=models.TextField(blank=True, max_length=5000),
        ),
        migrations.AddField(
            model_name="post",
            name="status",
            field=models.CharField(choices=[("published", "Published"), ("draft", "Draft")], default="published", max_length=12),
        ),
        migrations.CreateModel(
            name="MediaAsset",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("file", models.FileField(upload_to="post_media/%Y/%m/")),
                ("media_type", models.CharField(choices=[("photo", "Photo"), ("video", "Video")], max_length=8)),
                ("video_kind", models.CharField(blank=True, choices=[("short", "Short-form"), ("long", "Long-form")], max_length=8)),
                ("duration_seconds", models.DecimalField(blank=True, decimal_places=3, max_digits=10, null=True)),
                ("width", models.PositiveIntegerField()),
                ("height", models.PositiveIntegerField()),
                ("status", models.CharField(choices=[("published", "Published"), ("queued", "Pending upload")], default="published", max_length=12)),
                ("published_at", models.DateTimeField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("owner", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="media_assets", to=settings.AUTH_USER_MODEL)),
                ("post", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="media", to="content.post")),
            ],
            options={"ordering": ("created_at", "id")},
        ),
    ]
