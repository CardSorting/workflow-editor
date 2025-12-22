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
        
        # Define presets to load
        presets_data = [
            {
                'id_name': 'z_image_turbo',
                'name': 'z_image_turbo_workflow',
                'description': 'Fast image generation using Z Image Turbo',
                'file': 'z_image_turbo_workflow.json'
            },
            {
                'id_name': 'endlustria_lumica',
                'name': 'Endlustria Lumica',
                'description': 'High quality aesthetic generation using Endlustria Lumica v3',
                'file': 'endlustria_workflow.json'
            }
        ]

        for p_data in presets_data:
            # Look for file in the backend root directory (where manage.py is)
            file_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))), p_data['file'])
            if not os.path.exists(file_path):
                # Fallback for container where it might be in /app
                file_path = os.path.join('/app', p_data['file'])
            
            if not os.path.exists(file_path):
                self.stdout.write(self.style.WARNING(f'File not found: {file_path}, skipping...'))
                continue

            with open(file_path, 'r') as f:
                workflow_json = json.load(f)

            # Create Preset
            preset_id = uuid.uuid5(uuid.NAMESPACE_DNS, p_data['id_name'])
            Preset.objects.update_or_create(
                id=preset_id,
                defaults={
                    'name': p_data['name'],
                    'description': p_data['description'],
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

