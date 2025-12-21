from rest_framework import serializers
from .models import Preset, PresetCategory

class PresetCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = PresetCategory
        fields = '__all__'

class PresetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Preset
        fields = '__all__'
