from django.core.exceptions import ValidationError
from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from accounts.models import User
from .models import Post, PostComment, DirectThread

from .media_validation import validate_dimensions


class MediaDimensionValidationTests(SimpleTestCase):
    def test_accepts_landscape_1080p(self):
        self.assertIsNone(validate_dimensions(1920, 1080))

    def test_accepts_portrait_1080p(self):
        self.assertIsNone(validate_dimensions(1080, 1920))

    def test_accepts_square_image(self):
        self.assertIsNone(validate_dimensions(1080, 1080))

    def test_rejects_landscape_above_1080p(self):
        with self.assertRaises(ValidationError):
            validate_dimensions(2560, 1440)

    def test_rejects_portrait_above_1080p(self):
        with self.assertRaises(ValidationError):
            validate_dimensions(1440, 2560)

    def test_rejects_square_above_1080p(self):
        with self.assertRaises(ValidationError):
            validate_dimensions(1920, 1920)


class RemainingFeatureTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="owner",
            email="owner@example.test",
            password="test-password",
        )
        self.other = User.objects.create_user(
            username="other",
            email="other@example.test",
            password="test-password",
        )
        self.client.force_authenticate(self.owner)

    def test_owner_only_comment_and_post_delete(self):
        post = Post.objects.create(author=self.owner, body="Owned post")
        comment = PostComment.objects.create(
            post=post,
            author=self.owner,
            body="Owned comment",
        )
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.delete(f"/api/posts/{post.pk}/").status_code, 404)
        self.assertEqual(
            self.client.delete(f"/api/posts/comments/{comment.pk}/").status_code,
            404,
        )
        self.client.force_authenticate(self.owner)
        self.assertEqual(
            self.client.delete(f"/api/posts/comments/{comment.pk}/").status_code,
            204,
        )
        self.assertEqual(self.client.delete(f"/api/posts/{post.pk}/").status_code, 204)

    def test_follow_people_and_private_profile(self):
        people = self.client.get("/api/profile/people/")
        self.assertEqual(people.status_code, 200)
        self.assertTrue(any(person["id"] == self.other.pk for person in people.data))

        following = self.client.post(
            f"/api/profile/users/{self.other.pk}/follow/",
            {},
            format="json",
        )
        self.assertEqual(following.status_code, 200)
        self.assertTrue(following.data["is_following"])

        self.owner.is_private = True
        self.owner.save(update_fields=("is_private",))
        profile = self.client.get("/api/profile/owner/")
        self.assertEqual(profile.status_code, 200)
        self.assertTrue(profile.data["is_private"])

    def test_direct_thread_send_and_notification(self):
        response = self.client.post(
            "/api/social/messages/",
            {"username": "other", "text": "Hello"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        thread_id = response.data["id"]
        self.assertTrue(
            DirectThread.objects.filter(pk=thread_id).exists()
        )

        sent = self.client.post(
            f"/api/social/messages/{thread_id}/",
            {"text": "Another message"},
            format="json",
        )
        self.assertEqual(sent.status_code, 201)

        self.client.force_authenticate(self.other)
        notifications = self.client.get("/api/social/notifications/")
        self.assertEqual(notifications.status_code, 200)
        self.assertTrue(any(item["type"] == "message" for item in notifications.data))
