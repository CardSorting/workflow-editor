#!/bin/bash
set -e

PROJECT_ID=$(gcloud config get-value project)
REGION="us-central1"
BACKEND_SERVICE="workflow-editor-backend"
FRONTEND_SERVICE="workflow-editor-frontend"

echo "Deploying to Project: $PROJECT_ID"

# ==========================================
# 1. Deploy Backend
# ==========================================
echo "Building and deploying Backend..."
cd backend
gcloud builds submit --tag gcr.io/$PROJECT_ID/$BACKEND_SERVICE .
gcloud run deploy $BACKEND_SERVICE \
  --image gcr.io/$PROJECT_ID/$BACKEND_SERVICE \
  --platform managed \
  --region $REGION \
  --allow-unauthenticated \
  --set-env-vars DEBUG=False,ALLOWED_HOSTS="*"

# Get Backend URL
BACKEND_URL=$(gcloud run services describe $BACKEND_SERVICE --platform managed --region $REGION --format 'value(status.url)')
echo "Backend deployed at: $BACKEND_URL"
cd ..

# ==========================================
# 2. Deploy Frontend
# ==========================================
echo "Building and deploying Frontend..."
# Build with Backend URL and Cloud Build config
gcloud builds submit --config cloudbuild.yaml \
  --substitutions=_VITE_API_BASE_URL=$BACKEND_URL .

gcloud run deploy $FRONTEND_SERVICE \
  --image gcr.io/$PROJECT_ID/$FRONTEND_SERVICE \
  --platform managed \
  --region $REGION \
  --allow-unauthenticated

FRONTEND_URL=$(gcloud run services describe $FRONTEND_SERVICE --platform managed --region $REGION --format 'value(status.url)')

echo "=========================================="
echo "Deployment Complete!"
echo "Backend: $BACKEND_URL"
echo "Frontend: $FRONTEND_URL"
echo "=========================================="
