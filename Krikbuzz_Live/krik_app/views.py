from django import forms
from django.contrib import messages
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.shortcuts import redirect, render

from .models import UserProfile

User = get_user_model()

MAX_PROFILE_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB


def home(request):
    """Render the Krikbuzz Live match centre and its included sections."""
    return render(request, "index.html")


def dashboard(request):
    """Render the cricket dashboard page."""
    return render(request, "dashboard.html")


def register_view(request):
    """Register a standard user account and create its UserProfile."""
    if request.user.is_authenticated:
        return redirect("home")

    context = {"gender_choices": UserProfile.GENDER_CHOICES}

    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        email = request.POST.get("email", "").strip()
        password = request.POST.get("password", "")
        confirm_password = request.POST.get("confirm_password", "")
        phone_number = request.POST.get("phone_number", "").strip() or None
        gender = request.POST.get("gender", "").strip() or None
        date_of_birth = request.POST.get("date_of_birth", "").strip() or None
        profile_image = request.FILES.get("profile_image")
        profile_image = request.FILES.get("profile_image")

        if not username or not password:
            context["error"] = "Username and password are required."
            return render(request, "register.html", context)

        if password != confirm_password:
            context["error"] = "Passwords do not match."
            return render(request, "register.html", context)

        if User.objects.filter(username=username).exists():
            context["error"] = "Username is already taken."
            return render(request, "register.html", context)

        if phone_number and UserProfile.objects.filter(phone_number=phone_number).exists():
            context["error"] = "Phone number is already registered."
            return render(request, "register.html", context)

        if profile_image:
            if profile_image.size > MAX_PROFILE_IMAGE_SIZE:
                context["error"] = "Profile image must be 5 MB or smaller."
                return render(request, "register.html", context)
            try:
                profile_image = forms.ImageField().clean(profile_image)
            except ValidationError:
                context["error"] = "Please upload a valid image file."
                return render(request, "register.html", context)

        try:
            with transaction.atomic():
                user = User.objects.create_user(
                    username=username,
                    email=email,
                    password=password,
                )
                UserProfile.objects.create(
                    user=user,
                    phone_number=phone_number,
                    gender=gender,
                    date_of_birth=date_of_birth,
                    profile_image=profile_image,
                )
        except IntegrityError:
            context["error"] = "Could not create account. Please check your details."
            return render(request, "register.html", context)

        login(request, user)
        messages.success(request, "Account created successfully.")
        return redirect("home")

    return render(request, "register.html", context)


def login_view(request):
    """Authenticate and log in a standard (non-admin) user."""
    if request.user.is_authenticated:
        return redirect("home")

    context = {}

    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        password = request.POST.get("password", "")

        user = authenticate(request, username=username, password=password)
        if user is None:
            context["error"] = "Invalid username or password."
            return render(request, "login.html", context)

        if user.is_staff or user.is_superuser:
            context["error"] = "Admin accounts cannot log in here."
            return render(request, "login.html", context)

        login(request, user)
        return redirect("home")

    return render(request, "login.html", context)


def logout_view(request):
    """Log out the current user and redirect to login."""
    logout(request)
    return redirect("login")



