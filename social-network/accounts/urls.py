#this file is self made, no django thing... so
#create from here maybe?
from django.urls import path
from . import views

urlpatterns = [
    path("csrf/", views.csrf_token, name="csrf-token"),
    path("register/", views.register, name="register"),
    path("login/", views.login_view, name="login"),
    path("logout/", views.logout_view, name="logout"),
    path("me/", views.me, name="me"),
    path("delete/", views.delete_account, name="delete-account"), #added this so it can delete the accounts in the current sessions as logined as... 
]
