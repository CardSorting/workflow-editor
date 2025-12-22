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
            response = requests.get(f"{settings.COMFY_API_URL}/object_info", timeout=200)
            response.raise_for_status()
            return Response(response.json())
        except Exception as e:
            print(f"❌ Error fetching node types: {e}")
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
            print(f"🚀 Submitting workflow to ComfyUI: {settings.COMFY_API_URL}")
            response = requests.post(f"{settings.COMFY_API_URL}/prompt", json=payload, timeout=60)
            response.raise_for_status()
            data = response.json()
            
            prompt_id = data.get('prompt_id')
            print(f"✅ Workflow queued! Prompt ID: {prompt_id}")
            
            # ComfyUI /prompt returns {"prompt_id": "..."}
            return Response({
                "task_id": prompt_id,
                "status": "queued",
                "message": "Workflow execution queued"
            })
        except Exception as e:
             print(f"❌ Error submitting workflow: {e}")
             return Response(
                {"error": f"Failed to execute workflow: {str(e)}"},
                status=status.HTTP_502_BAD_GATEWAY
            )

class ExecuteBatchWorkflowView(ExecuteWorkflowView):
    permission_classes = [AllowAny]

    permission_classes = [AllowAny]

    def generate_cartesian_product(self, grid_def):
        """
        Generates a list of all parameter combinations from a grid definition.
        grid_def: { "node_id": { "param": [val1, val2] } }
        returns: [ { "node_id": { "param": val1 } }, ... ]
        """
        import itertools
        
        # 1. Extract all lists and their paths
        # path = (node_id, param_name)
        # value = list of options
        param_options = []
        static_values = {} # To hold non-list values to keep in every run

        # Helper to traverse and find lists
        # We assume structure: { NodeID: { Param: Val } }
        for node_id, params in grid_def.items():
            if not isinstance(params, dict):
                continue
            
            if node_id not in static_values:
                static_values[node_id] = {}

            for param_key, param_val in params.items():
                if isinstance(param_val, list):
                    param_options.append({
                        "path": (node_id, param_key),
                        "values": param_val
                    })
                else:
                    static_values[node_id][param_key] = param_val

        # 2. Cartesian Product
        # options_lists = [ [val1, val2], [valA, valB] ]
        lists_to_product = [p["values"] for p in param_options]
        all_combinations = list(itertools.product(*lists_to_product))
        
        result_batch = []
        
        for combo in all_combinations:
            # Create a run config based on static values
            # Deepish copy of static structure
            run_config = {k: v.copy() for k, v in static_values.items()}
            
            # Apply dynamic values
            for i, val in enumerate(combo):
                node_id, param_key = param_options[i]["path"]
                if node_id not in run_config:
                    run_config[node_id] = {}
                run_config[node_id][param_key] = val
            
            result_batch.append(run_config)

        # Handle case where no lists were found (just one run with static values)
        if not result_batch and static_values:
            result_batch.append(static_values)

        return result_batch

    def post(self, request):
        base_workflow_data = request.data.get('base_workflow')
        batch_data = request.data.get('batch_data')

        if not base_workflow_data or batch_data is None:
             return Response({"error": "Invalid request. 'base_workflow' and 'batch_data' are required."}, status=status.HTTP_400_BAD_REQUEST)

        # Normalize batch_data
        if isinstance(batch_data, dict):
            # Grid Mode: Generate permutations
            print("Received Grid definition. Generating permutations...")
            batch_data = self.generate_cartesian_product(batch_data)
        elif not isinstance(batch_data, list):
             return Response({"error": "batch_data must be a list or a grid definition object."}, status=status.HTTP_400_BAD_REQUEST)

        # 1. Convert visual workflow to ComfyUI format ONCE
        # We can optimize by converting the base first, then cloning it for each item.
        # Alternatively, apply overrides to visual workflow then convert. 
        # Applying to visual is safer if the convert logic does complex things.
        # But applying to Comfy structure is faster.
        # Let's apply to Comfy structure for performance, assuming simple overrides.
        
        try:
            # Helper to clone dict
            def clone(d):
                return json.loads(json.dumps(d))

            comfy_base = self.convert_visual_to_comfy(base_workflow_data)
            results = []
            success_count = 0
            fail_count = 0

            print(f"🚀 Starting batch execution of {len(batch_data)} items")

            for i, batch_item in enumerate(batch_data):
                try:
                    # Clone the base workflow
                    current_workflow = clone(comfy_base)

                    # Apply overrides
                    for node_id, inputs in batch_item.items():
                        if node_id in current_workflow:
                            node = current_workflow[node_id]
                            if 'inputs' in node:
                                node['inputs'].update(inputs)
                        else:
                            print(f"⚠️ Batch item {i}: Node {node_id} not found in base workflow")

                    # Submit to ComfyUI
                    payload = {
                        "prompt": current_workflow,
                        "client_id": str(uuid.uuid4())
                    }
                    
                    response = requests.post(f"{settings.COMFY_API_URL}/prompt", json=payload, timeout=30)
                    response.raise_for_status()
                    data = response.json()
                    
                    prompt_id = data.get('prompt_id')
                    results.append({
                        "task_id": prompt_id,
                        "status": "queued",
                        "index": i
                    })
                    success_count += 1
                    
                    # Small delay to ensure order and prevent rate limiting
                    time.sleep(0.05) 

                except Exception as item_error:
                    print(f"❌ Batch item {i} failed: {item_error}")
                    results.append({
                        "status": "failed",
                        "error": str(item_error),
                        "index": i
                    })
                    fail_count += 1

            message = f"Queued {success_count} workflows."
            if fail_count > 0:
                message += f" {fail_count} failed."

            print(f"✅ Batch execution completed. {message}")
            return Response({
                "tasks": results,
                "message": message,
                "summary": {
                    "total": len(batch_data),
                    "success": success_count,
                    "failed": fail_count
                }
            })

        except Exception as e:
             print(f"❌ Error in batch execution: {e}")
             return Response(
                {"error": f"Failed to execute batch: {str(e)}"},
                status=status.HTTP_502_BAD_GATEWAY
            )

class TaskStatusView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request, task_id):
        try:
            # ComfyUI history endpoint: /history/<prompt_id>
            history_url = f"{settings.COMFY_API_URL}/history/{task_id}"
            response = requests.get(history_url, timeout=30)
            
            if response.status_code == 200:
                data = response.json()
                if task_id in data:
                    print(f"✨ Task {task_id} completed!")
                    # Task is completed
                    task_data = data[task_id]
                    print(f"🔍 Debug History Data for {task_id}: {json.dumps(task_data, default=str)}")
                    
                    outputs = task_data.get('outputs', {})
                    print(f"🔍 Debug Outputs for {task_id}: {json.dumps(outputs, default=str)}")

                    images_list = []
                    node_images = {}
                    
                    for node_id, node_output in outputs.items():
                        # Handle images, gifs, and videos
                        for output_type in ['images', 'gifs', 'videos']:
                            if output_type in node_output:
                                node_uploads = []
                                for img in node_output[output_type]:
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
                                    "type": output_type,
                                    "uploads": node_uploads
                                }
                    
                    if not images_list:
                         print(f"⚠️ Warning: Task {task_id} completed but no images found in outputs.")

                    print(f"Returning {len(images_list)} images to client.")

                    return Response({
                        "status": "completed",
                        "task_id": task_id,
                        "images": images_list, # For top-level fallback
                        "result": {
                            "prompt_id": task_id,
                            "execution": {
                                "status": "completed",
                                "b2_uploads": node_images,
                                "execution_time": 0
                            }
                        }
                    })
                else:
                    # Not found in history -> could be processing or in queue
                    # Try to check queue to give more info
                    try:
                        queue_resp = requests.get(f"{settings.COMFY_API_URL}/queue", timeout=5)
                        queue_data = queue_resp.json()
                        # Check running or pending (simplified logic for now)
                        print(f"⏳ Task {task_id} still processing...")
                    except Exception:
                        pass
                        
                    return Response({
                        "status": "processing",
                        "task_id": task_id
                    })
            else:
                 print(f"⚠️  Task status returned {response.status_code} for {task_id}")
                 return Response({"status": "processing", "task_id": task_id }) # Fallback
        
        except (requests.Timeout, requests.ConnectionError) as e:
            # On transient network/timeout errors, don't fail, just say processing
            print(f"⏳ Transient error checking status for {task_id}: {e}")
            return Response({"status": "processing", "task_id": task_id})
        except requests.RequestException as e:
            # More serious request error
            print(f"❌ Error checking status for {task_id}: {e}")
            return Response(
                {"status": "failed", "error": str(e), "task_id": task_id},
                status=status.HTTP_200_OK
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
            # Increased timeout to 60s for cold starts
            response = requests.get(f"{settings.COMFY_API_URL}/object_info", timeout=200)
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
        except Exception as e:
            print(f"❌ Error fetching checkpoints: {e}")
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
