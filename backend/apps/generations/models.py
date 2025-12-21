from django.db import models
from django.contrib.auth.models import User
import uuid

class Generation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='generations', null=True, blank=True)
    image_url = models.URLField(max_length=500)
    image_filename = models.CharField(max_length=255, blank=True)
    file_size = models.IntegerField(null=True, blank=True)
    
    positive_prompt = models.TextField(blank=True)
    negative_prompt = models.TextField(blank=True)
    
    steps = models.IntegerField(default=28)
    cfg_scale = models.FloatField(default=6.0)
    seed = models.BigIntegerField(null=True, blank=True)
    width = models.IntegerField(default=1024)
    height = models.IntegerField(default=1024)
    sampler = models.CharField(max_length=50, default='euler_ancestral')
    scheduler = models.CharField(max_length=50, default='normal')
    model = models.CharField(max_length=100, blank=True)
    
    status = models.CharField(max_length=20, default='completed')
    prompt_id = models.CharField(max_length=100, blank=True)
    generation_time = models.FloatField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.username} - {self.id}"
