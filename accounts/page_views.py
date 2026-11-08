from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.decorators import login_required
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.shortcuts import redirect, render
from django.views.decorators.http import require_http_methods

from .models import User


@require_http_methods(["GET", "POST"])
def register_page(request):
    errors = []
    values = {"username": "", "email": ""}

    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        email = request.POST.get("email", "").strip().lower()
        password = request.POST.get("password", "")
        confirm_password = request.POST.get("confirm_password", "")

        values = {"username": username, "email": email}

        if not username or not email:
            errors.append("Username and email are required.")

        if password != confirm_password:
            errors.append("The passwords do not match.")

        if User.objects.filter(username__iexact=username).exists():
            errors.append("That username is already taken.")

        if User.objects.filter(email__iexact=email).exists():
            errors.append("That email address is already registered.")

        if not errors:
            try:
                validate_password(password)
            except ValidationError as exc:
                errors.extend(exc.messages)

        if not errors:
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
            )
            login(request, user)
            return redirect("dashboard")

    return render(
        request,
        "accounts/register.html",
        {"errors": errors, "values": values},
    )


@require_http_methods(["GET", "POST"])
def login_page(request):
    errors = []

    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        password = request.POST.get("password", "")

        user = authenticate(
            request,
            username=username,
            password=password,
        )

        if user is not None:
            login(request, user)
            return redirect("dashboard")

        errors.append("Invalid username or password.")

    return render(request, "accounts/login.html", {"errors": errors})


@login_required(login_url="/login/")
def dashboard(request):
    return render(request, "accounts/dashboard.html")


@require_http_methods(["POST"])
@login_required(login_url="/login/")
def logout_page(request):
    logout(request)
    return redirect("login")