from django.contrib import admin
from django.urls import path, include
from apps.users.views import RegisterView, CustomLoginView, CurrentUserView
from rest_framework_simplejwt.views import (
    TokenRefreshView,
)

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/workflows/', include('apps.workflows.urls')),
    path('api/generations/', include('apps.generations.urls')),
    
    # Auth endpoints
    path('api/auth/register/', RegisterView.as_view(), name='auth_register'),
    path('api/auth/me/', CurrentUserView.as_view(), name='current_user'),
    path('api/auth/login/', CustomLoginView.as_view(), name='token_obtain_pair'),
    path('api/auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
]
