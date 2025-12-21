from rest_framework import serializers
from .models import Generation

class GenerationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Generation
        fields = '__all__'

class GalleryImageSerializer(serializers.Serializer):
    image_url = serializers.URLField(required=True)
    image_filename = serializers.CharField(required=False, allow_blank=True)
    file_size = serializers.IntegerField(required=False, allow_null=True)
    positive_prompt = serializers.CharField(required=False, allow_blank=True)
    negative_prompt = serializers.CharField(required=False, allow_blank=True)
    steps = serializers.IntegerField(required=False, default=28)
    cfg_scale = serializers.FloatField(required=False, default=6.0)
    seed = serializers.IntegerField(required=False, allow_null=True)
    width = serializers.IntegerField(required=False, default=1024)
    height = serializers.IntegerField(required=False, default=1024)
    sampler = serializers.CharField(required=False, default='euler_ancestral')
    scheduler = serializers.CharField(required=False, default='normal')
    prompt_id = serializers.CharField(required=False)
    generation_time = serializers.FloatField(required=False, allow_null=True)
