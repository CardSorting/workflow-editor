from rest_framework import viewsets, views, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticatedOrReadOnly, AllowAny
import uuid
import time
from .models import Preset, PresetCategory
from .serializers import PresetSerializer, PresetCategorySerializer

class NodeTypesView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        # Mock ComfyUI node types
        return Response({
            "KSampler": {
                "input": {"required": {"model": ["MODEL"], "seed": ["INT"], "steps": ["INT"], "cfg": ["FLOAT"], "sampler_name": ["STRING"], "scheduler": ["STRING"], "positive": ["CONDITIONING"], "negative": ["CONDITIONING"], "latent_image": ["LATENT"]}},
                "output": ["LATENT"],
                "category": "sampling",
                "description": "Uses the provided model to denoise the latent image."
            },
            "CheckpointLoaderSimple": {
                "input": {"required": {"ckpt_name": ["STRING"]}},
                "output": ["MODEL", "CLIP", "VAE"],
                "category": "loaders",
                "description": "Loads a checkpoint."
            },
            "EmptyLatentImage": {
                "input": {"required": {"width": ["INT"], "height": ["INT"], "batch_size": ["INT"]}},
                "output": ["LATENT"],
                "category": "latent",
                "description": "Creates an empty latent image."
            },
            # Add more mock nodes as needed
        })

class ValidateWorkflowView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        # Mock validation - always valid
        return Response({"valid": True, "errors": []})

class ExecuteWorkflowView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        # Mock execution - return a task ID
        task_id = str(uuid.uuid4())
        return Response({
            "task_id": task_id,
            "status": "queued",
            "message": "Workflow execution queued"
        })

class TaskStatusView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request, task_id):
        # Mock completion after a short delay simulation
        # In a real app, this would check celery/redis
        return Response({
            "status": "completed",
            "task_id": task_id,
            "result": {
                "images": [
                    {
                        "url": "https://picsum.photos/1024/1024",
                        "filename": f"image_{task_id}.png",
                        "size": 1024 * 1024
                    }
                ]
            }
        })

class PresetCategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = PresetCategory.objects.all()
    serializer_class = PresetCategorySerializer
    permission_classes = [AllowAny]

class PresetViewSet(viewsets.ModelViewSet):
    queryset = Preset.objects.all()
    serializer_class = PresetSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
