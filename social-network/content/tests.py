from django.core.exceptions import ValidationError
from django.test import SimpleTestCase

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
