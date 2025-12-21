from rest_framework import serializers
from .models import Preset, PresetCategory

class PresetCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = PresetCategory
        fields = '__all__'

class PresetSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.label', read_only=True)
    author_username = serializers.CharField(source='author.username', read_only=True)
    average_rating = serializers.FloatField(source='rating', read_only=True)
    usage_count = serializers.IntegerField(source='downloads', read_only=True)
    difficulty = serializers.SerializerMethodField()
    tags = serializers.SerializerMethodField()
    node_count = serializers.SerializerMethodField()
    is_featured = serializers.SerializerMethodField()
    rating_count = serializers.IntegerField(default=0, read_only=True)

    class Meta:
        model = Preset
        fields = [
            'id', 'name', 'description', 'category', 'category_name',
            'version', 'thumbnail_url', 'workflow_json', 'parameters',
            'author', 'author_username', 'created_at', 'updated_at',
            'is_public', 'usage_count', 'average_rating', 'difficulty',
            'tags', 'node_count', 'is_featured', 'rating_count'
        ]

    def get_difficulty(self, obj):
        return obj.parameters.get('difficulty', 'beginner')

    def get_tags(self, obj):
        return obj.parameters.get('tags', [])

    def get_node_count(self, obj):
        if not obj.workflow_json:
            return 0
        nodes = obj.workflow_json.get('nodes')
        if nodes is not None:
            # Visual format (list of nodes)
            if isinstance(nodes, list):
                return len(nodes)
            return 0
        
        # API format (dictionary of nodes)
        # In API format, the top level itself might be the nodes dict, 
        # or it might have a 'nodes' key if wrapped.
        # Check if the root is a dict and has keys that look like node IDs (numeric or UUID-ish)
        if isinstance(obj.workflow_json, dict):
            # If all values are dicts with 'class_type', it's likely API format
            if all(isinstance(v, dict) and 'class_type' in v for v in obj.workflow_json.values()):
                return len(obj.workflow_json)
        return 0

    def get_is_featured(self, obj):
        return obj.parameters.get('is_featured', False)
