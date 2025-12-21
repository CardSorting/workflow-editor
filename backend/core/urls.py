from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/workflows/', include('apps.workflows.urls')),
    path('api/generations/', include('apps.generations.urls')),
]
