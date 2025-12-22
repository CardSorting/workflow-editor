from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'preset-categories', views.PresetCategoryViewSet)
router.register(r'presets', views.PresetViewSet)

urlpatterns = [
    path('node-types/', views.NodeTypesView.as_view(), name='node-types'),
    path('validate/', views.ValidateWorkflowView.as_view(), name='validate-workflow'),
    path('execute-visual/', views.ExecuteWorkflowView.as_view(), name='execute-visual'),
    path('task-status/<str:task_id>/', views.TaskStatusView.as_view(), name='task-status'),
    path('batch-execute/', views.ExecuteBatchWorkflowView.as_view(), name='batch-execute'),
    path('checkpoints/', views.CheckpointsView.as_view(), name='checkpoints'),
    path('checkpoints/thumbnails/', views.CheckpointThumbnailsView.as_view(), name='checkpoint-thumbnails'),
    path('checkpoints/preview/', views.GenerateCheckpointPreviewView.as_view(), name='checkpoint-preview'),
    path('', include(router.urls)),
]
