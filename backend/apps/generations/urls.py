from django.urls import path
from . import views

urlpatterns = [
    path('gallery/', views.GalleryView.as_view(), name='gallery'),
    path('gallery/save/', views.GallerySaveView.as_view(), name='gallery-save'),
]
