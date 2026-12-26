import tempfile
from io import BytesIO

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.urls import reverse

from PIL import Image

from .models import UserProfile

User = get_user_model()


class AuthViewsTests(TestCase):
    def test_register_creates_standard_user_and_profile(self):
        response = self.client.post(
            reverse("register"),
            {
                "username": "alice",
                "email": "alice@example.com",
                "phone_number": "+919876543210",
                "gender": "FEMALE",
                "date_of_birth": "2000-01-15",
                "password": "strongpassword123",
                "confirm_password": "strongpassword123",
            },
        )
        self.assertRedirects(response, reverse("home"))
        user = User.objects.get(username="alice")
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)
        self.assertEqual(user.profile.phone_number, "+919876543210")
        self.assertEqual(user.profile.gender, "FEMALE")
        self.assertEqual(str(user.profile), "alice")

    def register_with_image(self, upload):
        return self.client.post(
            reverse("register"),
            {
                "username": "carol",
                "password": "strongpassword123",
                "confirm_password": "strongpassword123",
                "profile_image": upload,
            },
        )

    def test_register_saves_and_displays_profile_image(self):
        buffer = BytesIO()
        Image.new("RGB", (10, 10), "green").save(buffer, "PNG")
        upload = SimpleUploadedFile("me.png", buffer.getvalue(), "image/png")
        with tempfile.TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            response = self.register_with_image(upload)
            self.assertRedirects(response, reverse("home"))
            profile = User.objects.get(username="carol").profile
            self.assertTrue(profile.profile_image.storage.exists(profile.profile_image.name))
            self.assertContains(self.client.get(reverse("home")), profile.profile_image.url)

    def test_register_rejects_non_image_upload(self):
        response = self.register_with_image(
            SimpleUploadedFile("me.png", b"not an image", "image/png")
        )
        self.assertContains(response, "Please upload a valid image file.")
        self.assertFalse(User.objects.filter(username="carol").exists())

    def test_register_rejects_oversized_image(self):
        response = self.register_with_image(
            SimpleUploadedFile("me.png", b"0" * (5 * 1024 * 1024 + 1), "image/png")
        )
        self.assertContains(response, "Profile image must be 5 MB or smaller.")
        self.assertFalse(User.objects.filter(username="carol").exists())

    def test_standard_user_can_login(self):
        User.objects.create_user(username="bob", password="password123")
        response = self.client.post(
            reverse("login"),
            {"username": "bob", "password": "password123"},
        )
        self.assertRedirects(response, reverse("home"))

    def test_admin_user_cannot_login(self):
        User.objects.create_superuser(
            username="adminuser",
            email="admin@example.com",
            password="password123",
        )
        response = self.client.post(
            reverse("login"),
            {"username": "adminuser", "password": "password123"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Admin accounts cannot log in here.")
