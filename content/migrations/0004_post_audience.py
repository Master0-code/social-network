
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("content", "0003_community"),
    ]

    operations = [
        migrations.AddField(
            model_name="post",
            name="audience",
            field=models.CharField(
                choices=[
                    ("public", "Public"),
                    ("followers", "Followers"),
                    ("community", "Specific community"),
                ],
                db_index=True,
                default="public",
                max_length=12,
            ),
        ),
        migrations.AddField(
            model_name="post",
            name="community",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="posts",
                to="content.community",
            ),
        ),
    ]
