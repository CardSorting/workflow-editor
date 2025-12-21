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
    path('', include(router.urls)),
]
