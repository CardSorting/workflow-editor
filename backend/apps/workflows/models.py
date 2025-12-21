from django.db import models
from django.contrib.auth.models import User

class PresetCategory(models.Model):
    id = models.CharField(max_length=100, primary_key=True)
    label = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    icon = models.CharField(max_length=50, blank=True)
    order = models.IntegerField(default=0)

    class Meta:
        ordering = ['order']

    def __str__(self):
        return self.label

class Preset(models.Model):
    id = models.UUIDField(primary_key=True)
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    category = models.ForeignKey(PresetCategory, on_delete=models.SET_NULL, null=True, related_name='presets')
    version = models.CharField(max_length=50, default='1.0.0')
    thumbnail_url = models.URLField(blank=True, null=True)
    workflow_json = models.JSONField(default=dict)
    parameters = models.JSONField(default=dict)
    author = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_public = models.BooleanField(default=True)
    downloads = models.IntegerField(default=0)
    rating = models.FloatField(default=0.0)

    def __str__(self):
        return self.name
