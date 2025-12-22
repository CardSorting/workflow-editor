import requests
import json
import time
import random
import sys

BACKEND_URL = "https://workflow-editor-backend-ko73eq7jya-uc.a.run.app"
WORKFLOW_FILE = "z_image_turbo_workflow.json"

def test_backend_generation():
    # 1. Load Workflow
    print(f"Loading workflow from {WORKFLOW_FILE}...")
    with open(WORKFLOW_FILE, 'r') as f:
        workflow = json.load(f)

    # 2. Randomize Seed
    seed = random.randint(1, 1000000000)
    print(f"Randomized seed: {seed}")
    
    # Locate KSampler or similar node to update seed
    # Logic from test_workflow.py:
    for node_id, node in workflow.items():
        if node["class_type"] == "SamplerCustom":
             if "noise" in node["inputs"]:
                 # This workflow uses a separate RandomNoise node, typically.
                 # Let's check for RandomNoise if SamplerCustom doesn't have a direct seed_int
                 pass
        
        # Check for RandomNoise node commonly used with separate samplers
        if node["class_type"] == "RandomNoise":
             if "noise_seed" in node["inputs"]:
                 node["inputs"]["noise_seed"] = seed
        
        # Standard KSampler fallback
        if "inputs" in node and "seed" in node["inputs"]:
            node["inputs"]["seed"] = seed

    # 3. Request Execution
    print(f"Sending request to {BACKEND_URL}/api/workflows/execute-visual/...")
    
    payload = {"workflow": workflow}
    try:
        response = requests.post(f"{BACKEND_URL}/api/workflows/execute-visual/", json=payload)
        response.raise_for_status()
        data = response.json()
        
        task_id = data.get('task_id')
        print(f"Task Queued! ID: {task_id}")
        
        if not task_id:
            print("Error: No task_id returned")
            return

        # 4. Poll Status
        print("Polling status...")
        start_time = time.time()
        while True:
            status_resp = requests.get(f"{BACKEND_URL}/api/workflows/task-status/{task_id}/")
            status_data = status_resp.json()
            
            status = status_data.get('status')
            print(f"Status: {status}")
            
            if status == 'completed':
                print("✅ Generation Completed!")
                images = status_data.get('images', [])
                for img in images:
                    print(f"Generated Image: {img.get('url')}")
                break
            
            if status == 'failed':
                print(f"❌ Generation Failed: {status_data.get('error')}")
                break
                
            elapsed = time.time() - start_time
            if elapsed > 120: # 2 minute timeout
                print("❌ Timeout waiting for generation")
                break
                
            time.sleep(2)
            
    except requests.RequestException as e:
        print(f"Request failed: {e}")
        try:
            print(e.response.text)
        except:
            pass

if __name__ == "__main__":
    test_backend_generation()
