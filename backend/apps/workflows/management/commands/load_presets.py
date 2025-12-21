from django.core.management.base import BaseCommand
from apps.workflows.models import Preset, PresetCategory
import json
import uuid
import os

class Command(BaseCommand):
    help = 'Loads initial presets'

    def handle(self, *args, **options):
        # Create category
        category, created = PresetCategory.objects.get_or_create(
            id='image-generation',
            defaults={
                'label': 'Image Generation',
                'description': 'Workflows for generating images',
                'order': 1
            }
        )
        
        # Load workflow file
        file_path = '/Users/bozoegg/Desktop/workflow-editor/z_image_turbo_workflow.json'
        if not os.path.exists(file_path):
            self.stdout.write(self.style.ERROR(f'File not found: {file_path}'))
            return

        with open(file_path, 'r') as f:
            workflow_json = json.load(f)

        # Create Preset
        preset_id = uuid.uuid5(uuid.NAMESPACE_DNS, 'z_image_turbo')
        Preset.objects.update_or_create(
            id=preset_id,
            defaults={
                'name': 'z_image_turbo_workflow',
                'description': 'Fast image generation using Z Image Turbo',
                'category': category,
                'workflow_json': workflow_json,
                'parameters': {
                    "seed": {"node_id": "3", "field": "seed"},
                    "steps": {"node_id": "3", "field": "steps"},
                    "cfg": {"node_id": "3", "field": "cfg"},
                    "sampler_name": {"node_id": "3", "field": "sampler_name"},
                    "scheduler": {"node_id": "3", "field": "scheduler"},
                    "width": {"node_id": "5", "field": "width"},
                    "height": {"node_id": "5", "field": "height"},
                    "positive_prompt": {"node_id": "6", "field": "text"},
                    "negative_prompt": {"node_id": "7", "field": "text"}
                },
                'version': '1.0.0',
                'is_public': True
            }
        )
        
        self.stdout.write(self.style.SUCCESS('Successfully loaded presets'))
