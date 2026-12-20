import json

from django.contrib.auth import (
    authenticate,
    get_user_model,
    login,
    logout,
)
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .serializers import RegisterSerializer, UserSerializer


def get_request_data(request):
    """
    Accept normal parsed request data and JSON strings.
    """
    data = request.data

    if isinstance(data, str):
        try:
            data = json.loads(data)
        except json.JSONDecodeError:
            return None

    if not isinstance(data, dict):
        return None

    return data


@ensure_csrf_cookie
@api_view(["GET"])
@permission_classes([AllowAny])
def csrf_token(request):
    """
    Return a CSRF token to the frontend.

    Required when the frontend and backend use different domains.
    """
    return Response({
        "csrfToken": get_token(request),
    })


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    data = get_request_data(request)

    if data is None:
        return Response(
            {"detail": "Invalid registration data."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    serializer = RegisterSerializer(data=data)

    if serializer.is_valid():
        user = serializer.save()
        login(request, user)

        return Response(
            UserSerializer(user).data,
            status=status.HTTP_201_CREATED,
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    data = get_request_data(request)

    if data is None:
        return Response(
            {"detail": "Invalid login data. Expected JSON object."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    username = data.get("username", "")
    password = data.get("password", "")

    if not isinstance(username, str) or not isinstance(password, str):
        return Response(
            {"detail": "Username and password must be text."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    username = username.strip()

    if not username or not password:
        return Response(
            {"detail": "Username and password are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = authenticate(
        request,
        username=username,
        password=password,
    )

    if user is None:
        return Response(
            {"detail": "Invalid username or password."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    login(request, user)

    return Response(UserSerializer(user).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request):
    logout(request)

    return Response({
        "detail": "Logged out successfully.",
    })


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def me(request):
    if request.method == "GET":
        return Response(UserSerializer(request.user).data)

    data = get_request_data(request)

    if data is None:
        return Response(
            {"detail": "Invalid profile data."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    allowed_fields = {"first_name", "last_name"}
    unexpected_fields = set(data.keys()) - allowed_fields

    if unexpected_fields:
        return Response(
            {
                "detail": (
                    "Only first_name and last_name "
                    "can be updated here."
                )
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    if "first_name" in data:
        request.user.first_name = data["first_name"]

    if "last_name" in data:
        request.user.last_name = data["last_name"]

    request.user.save()

    return Response(UserSerializer(request.user).data)


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def delete_account(request):
    user = request.user

    logout(request)
    user.delete()

    return Response(status=status.HTTP_204_NO_CONTENT)