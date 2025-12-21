from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.utils import timezone
import uuid
from .models import Generation
from .serializers import GenerationSerializer, GalleryImageSerializer

class GalleryView(generics.ListAPIView):
    serializer_class = GenerationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Generation.objects.filter(user=self.request.user)

class GallerySaveView(generics.CreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = GalleryImageSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        generation = Generation.objects.create(
            user=request.user,
            **serializer.validated_data,
            status='completed',
        )
        
        return Response(
            GenerationSerializer(generation).data,
            status=status.HTTP_201_CREATED
        )
