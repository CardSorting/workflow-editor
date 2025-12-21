from rest_framework import viewsets, views, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticatedOrReadOnly, AllowAny
from django.conf import settings
import uuid
import time
import requests
import json
from .models import Preset, PresetCategory
from .serializers import PresetSerializer, PresetCategorySerializer

class NodeTypesView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        try:
            response = requests.get(f"{settings.COMFY_API_URL}/object_info")
            response.raise_for_status()
            return Response(response.json())
        except requests.RequestException as e:
            return Response(
                {"error": f"Failed to fetch node types: {str(e)}"},
                status=status.HTTP_502_BAD_GATEWAY
            )

class ValidateWorkflowView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        # Validation is often local or custom, but we can mock success for now
        # or implement specific validation logic if the external API supports it.
        # For now, we'll assume valid if it's valid JSON.
        return Response({"valid": True, "errors": []})

class ExecuteWorkflowView(views.APIView):
    permission_classes = [AllowAny]

    def convert_visual_to_comfy(self, visual_workflow):
        """
        Convert visual format (nodes, edges) to ComfyUI API format (dict of nodes)
        """
        nodes = visual_workflow.get('nodes', [])
        edges = visual_workflow.get('edges', [])
        
        comfy_workflow = {}
        
        for node in nodes:
            node_id = node.get('id')
            data = node.get('data', {})
            class_type = data.get('classType')
            
            if not node_id or not class_type:
                continue
                
            # Basic node structure
            comfy_node = {
                "inputs": data.get('inputs', {}).copy(),
                "class_type": class_type,
                "_meta": {
                    "title": data.get('label', class_type)
                }
            }
            
            # Add connections from edges
            for edge in edges:
                if edge.get('target') == node_id:
                    target_handle = edge.get('targetHandle')
                    source_id = edge.get('source')
                    source_handle = edge.get('sourceHandle', 'output_0')
                    
                    # ComfyUI source handles are usually 'output_0', 'output_1', etc.
                    # We need the index as an integer.
                    try:
                        source_index = int(source_handle.replace('output_', ''))
                    except (ValueError, TypeError):
                        source_index = 0
                        
                    if target_handle:
                        comfy_node['inputs'][target_handle] = [str(source_id), source_index]
            
            comfy_workflow[str(node_id)] = comfy_node
            
        return comfy_workflow

    def post(self, request):
        workflow = request.data.get('workflow')
        if not workflow:
             return Response({"error": "No workflow provided"}, status=status.HTTP_400_BAD_REQUEST)

        # If it looks like a visual workflow (has nodes/edges), convert it
        if isinstance(workflow, dict) and ('nodes' in workflow or 'edges' in workflow):
            workflow = self.convert_visual_to_comfy(workflow)

        # Standard ComfyUI /prompt endpoint expects {"prompt": ...}
        payload = {
            "prompt": workflow,
            "client_id": str(uuid.uuid4())
        }

        try:
            response = requests.post(f"{settings.COMFY_API_URL}/prompt", json=payload)
            response.raise_for_status()
            data = response.json()
            
            # ComfyUI /prompt returns {"prompt_id": "..."}
            return Response({
                "task_id": data.get('prompt_id'),
                "status": "queued",
                "message": "Workflow execution queued"
            })
        except requests.RequestException as e:
             return Response(
                {"error": f"Failed to execute workflow: {str(e)}"},
                status=status.HTTP_502_BAD_GATEWAY
            )

class TaskStatusView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request, task_id):
        try:
            # ComfyUI history endpoint: /history/<prompt_id>
            history_url = f"{settings.COMFY_API_URL}/history/{task_id}"
            response = requests.get(history_url)
            
            if response.status_code == 200:
                data = response.json()
                if task_id in data:
                    # Task is completed
                    task_data = data[task_id]
                    outputs = task_data.get('outputs', {})
                    
                    images_list = []
                    node_images = {}
                    
                    for node_id, node_output in outputs.items():
                        if 'images' in node_output:
                            node_uploads = []
                            for img in node_output['images']:
                                # Correct Modal URL format: /outputs/{filename}
                                # The filename includes subfolder if any in ComfyUI output
                                filename = img['filename']
                                if img.get('subfolder'):
                                    filename = f"{img['subfolder']}/{filename}"
                                    
                                img_url = f"{settings.COMFY_API_URL}/outputs/{filename}"
                                
                                img_obj = {
                                    "url": img_url,
                                    "filename": img['filename'],
                                    "type": img.get('type', 'output'),
                                    "node_id": node_id
                                }
                                images_list.append(img_obj)
                                node_uploads.append(img_obj)
                            
                            node_images[node_id] = {
                                "type": "images",
                                "uploads": node_uploads
                            }
                    
                    return Response({
                        "status": "completed",
                        "task_id": task_id,
                        "images": images_list, # For top-level fallback
                        "result": {
                            "prompt_id": task_id,
                            "execution": {
                                "status": "completed",
                                "b2_uploads": node_images,
                                "execution_time": 0 # ComfyUI history doesn't easily give this
                            }
                        }
                    })
                else:
                    # Not found in history -> could be processing or in queue
                    # We can check queue: /queue
                    queue_resp = requests.get(f"{settings.COMFY_API_URL}/queue")
                    queue_data = queue_resp.json()
                    
                    # Check running or pending
                    # detailed implementation omitted for brevity, assuming 'processing' if not in history
                    return Response({
                        "status": "processing",
                        "task_id": task_id
                    })
            else:
                 return Response({"status": "processing", "task_id": task_id }) # Fallback

        except requests.RequestException as e:
            # On error, maybe just say processing or failed
            return Response(
                {"status": "failed", "error": str(e), "task_id": task_id},
                status=status.HTTP_200_OK # Return 200 with failed status for frontend handling
            )

class PresetCategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = PresetCategory.objects.all()
    serializer_class = PresetCategorySerializer
    permission_classes = [AllowAny]

class PresetViewSet(viewsets.ModelViewSet):
    queryset = Preset.objects.all()
    serializer_class = PresetSerializer
    permission_classes = [AllowAny]

class CheckpointsView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        try:
            # Fetch generic object_info to find the right node
            response = requests.get(f"{settings.COMFY_API_URL}/object_info")
            response.raise_for_status()
            data = response.json()
            
            # Try to find a node that looks like a CheckpointLoader
            # Common names: CheckpointLoaderSimple, CheckpointLoader, etc.
            # We look for one that has 'ckpt_name' in required inputs
            
            checkpoint_list = []
            
            target_nodes = ['CheckpointLoaderSimple', 'CheckpointLoader', 'UNETLoader']
            
            # Use a set to avoid duplicates
            all_checkpoints = set()
            
            for node_name in target_nodes:
                if node_name in data:
                    node_info = data[node_name]
                    inputs = node_info.get('input', {}).get('required', {})
                    
                    # Check for ckpt_name (Checkpoints) or unet_name (UNETs)
                    for param in ['ckpt_name', 'unet_name']:
                        if param in inputs:
                            options_raw = inputs[param]
                            # ComfyUI object_info returns a list where the first element is the list of options
                            if isinstance(options_raw, list) and len(options_raw) > 0 and isinstance(options_raw[0], list):
                                all_checkpoints.update(options_raw[0])
            
            # Convert back to sorted list
            checkpoint_list = sorted(list(all_checkpoints))
            
            return Response({"checkpoints": checkpoint_list})
        except requests.RequestException as e:
            return Response(
                {"error": f"Failed to fetch checkpoints: {str(e)}"},
                status=status.HTTP_502_BAD_GATEWAY
            )

class CheckpointThumbnailsView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        # Stub implementation. In the future, this could return cached thumbnails from a DB/Storage.
        return Response({"thumbnails": {}})

class GenerateCheckpointPreviewView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        # Stub implementation. Real implementation would trigger a workflow.
        return Response({"success": False, "error": "Not implemented yet"})
