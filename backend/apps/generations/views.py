from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.utils import timezone
import uuid
from .models import Generation
from .serializers import GenerationSerializer, GalleryImageSerializer

class GalleryView(generics.ListAPIView):
    serializer_class = GenerationSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return Generation.objects.all()

class GallerySaveView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    serializer_class = GalleryImageSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        # In public mode, user is optional/null
        user = request.user if request.user.is_authenticated else None
        
        generation = Generation.objects.create(
            user=user,
            **serializer.validated_data,
            status='completed',
        )
        
        return Response(
            GenerationSerializer(generation).data,
            status=status.HTTP_201_CREATED
        )
