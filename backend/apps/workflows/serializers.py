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
        nodes = obj.workflow_json.get('nodes', [])
        if isinstance(nodes, list):
            return len(nodes)
        if isinstance(nodes, dict):
             return len(nodes)
        return 0

    def get_is_featured(self, obj):
        return obj.parameters.get('is_featured', False)
