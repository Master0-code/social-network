"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""


from django.contrib import admin
from django.urls import include, path
from django.conf import settings
from django.conf.urls.static import static
from accounts import page_views

urlpatterns = [
    path("admin/", admin.site.urls),

    # Website pages
    path("", page_views.dashboard, name="home"),
    path("register/", page_views.register_page, name="register-page"),
    path("login/", page_views.login_page, name="login"),
    path("dashboard/", page_views.dashboard, name="dashboard"),
    path("logout/", page_views.logout_page, name="logout-page"),

    # Existing API
    path("api/auth/", include("accounts.urls")),
    #Added for Posting and all
    path("api/profile/", include("accounts.profile_urls")),
    path("api/posts/", include("content.urls")),
    path("api/communities/", include("content.community_urls")),
    path("api/social/", include("content.social_urls")),
]

if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT,
    )