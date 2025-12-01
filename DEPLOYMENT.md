# Deployment Guide - Workflow Editor

This guide covers deploying the workflow editor to production.

## Prerequisites

- Django backend running and accessible
- For Cloud Run: GCP account, gcloud CLI installed
- For self-hosted: Domain name with DNS control, Server with Docker/Nginx, SSL certificate

## Deployment Options

### Option 1: Google Cloud Run (Recommended)

**Serverless deployment with automatic scaling and built-in SSL.**

See the complete guide: [Deploy to Cloud Run](../decentralized_compute_cluster/docs/tasks/03-deploy/DEPLOY_TO_CLOUDRUN.md)

**Quick Start:**

```bash
# Build and push Docker image
docker build \
  --build-arg VITE_API_BASE_URL=https://aidreambees-XXXXX.run.app \
  -t gcr.io/YOUR_PROJECT_ID/workflow-editor:latest \
  .

docker push gcr.io/YOUR_PROJECT_ID/workflow-editor:latest

# Deploy to Cloud Run
gcloud run deploy workflow-editor \
  --image gcr.io/YOUR_PROJECT_ID/workflow-editor:latest \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 512Mi \
  --cpu 1 \
  --max-instances 10 \
  --min-instances 0
```

**Benefits:**
- ✅ Automatic scaling (scale to zero when idle)
- ✅ Pay only for traffic
- ✅ Built-in SSL and CDN
- ✅ No server management
- ✅ Pattern-based CORS automatically configured

### Option 2: Docker + Nginx (Self-Hosted)

#### 1. Build Docker Image

```bash
docker build -t workflow-editor:latest .
```

#### 2. Run Container

```bash
docker run -d \
  --name workflow-editor \
  -p 3000:80 \
  --restart unless-stopped \
  workflow-editor:latest
```

#### 3. Configure Nginx Reverse Proxy

Create `/etc/nginx/sites-available/editor.yourdomain.com`:

```nginx
server {
    listen 80;
    server_name editor.yourdomain.com;
    
    # Redirect to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name editor.yourdomain.com;
    
    # SSL Configuration
    ssl_certificate /etc/letsencrypt/live/editor.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/editor.yourdomain.com/privkey.pem;
    
    # SSL Settings
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;
    ssl_ciphers 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384';
    ssl_session_timeout 1d;
    ssl_session_cache shared:SSL:50m;
    ssl_stapling on;
    ssl_stapling_verify on;
    
    # Proxy to Docker container
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

#### 4. Enable Site

```bash
sudo ln -s /etc/nginx/sites-available/editor.yourdomain.com /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

#### 5. Get SSL Certificate

```bash
sudo certbot --nginx -d editor.yourdomain.com
```

### Option 2: Vercel (Instant Deployment)

#### 1. Install Vercel CLI

```bash
npm install -g vercel
```

#### 2. Deploy

```bash
vercel
```

Follow the prompts to configure:
- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`

#### 3. Configure Environment Variables

In Vercel dashboard, add:
```
VITE_API_BASE_URL=https://yourdomain.com
```

#### 4. Configure Custom Domain

In Vercel dashboard:
1. Go to Settings → Domains
2. Add `editor.yourdomain.com`
3. Follow DNS configuration instructions

### Option 3: Netlify

#### 1. Create `netlify.toml`

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[build.environment]
  VITE_API_BASE_URL = "https://yourdomain.com"
```

#### 2. Deploy via CLI

```bash
npm install -g netlify-cli
netlify deploy --prod
```

Or connect your Git repository in the Netlify dashboard.

### Option 4: Static Server (Nginx only)

#### 1. Build the Application

```bash
npm run build
```

#### 2. Copy Files to Server

```bash
scp -r dist/* user@server:/var/www/workflow-editor/
```

#### 3. Configure Nginx

```nginx
server {
    listen 80;
    server_name editor.yourdomain.com;
    
    root /var/www/workflow-editor;
    index index.html;
    
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

## DNS Configuration

Add an A record for your subdomain:

```
Type: A
Name: editor
Value: YOUR_SERVER_IP
TTL: 3600
```

Or use a CNAME for CDN deployments:

```
Type: CNAME
Name: editor
Value: your-app.vercel.app
TTL: 3600
```

## Environment Configuration

### Development

```env
VITE_API_BASE_URL=http://localhost:8000
```

### Production

Update `.env.production`:

```env
VITE_API_BASE_URL=https://yourdomain.com
```

Or set via environment variables in your hosting platform.

## Django Backend Configuration

### CORS Configuration

#### For Cloud Run Deployments (Recommended)

The backend uses **pattern-based CORS** which automatically allows all Cloud Run services (*.run.app). No configuration needed!

The backend is already configured with:

```python
# backend/config/settings/production.py
# Pattern-based CORS for Cloud Run
CORS_ALLOWED_ORIGIN_REGEXES = [
    r"^https://.*\.run\.app$",  # All Cloud Run services
]

CORS_ALLOW_CREDENTIALS = True
```

Your workflow-editor deployed to Cloud Run will work automatically.

#### For Static Domain Deployments

If deploying to a static domain (not Cloud Run), add your domain:

**Development** (`backend/config/settings/development.py`):

```python
CORS_ALLOWED_ORIGINS = [
    "http://localhost:5173",
    # ... other origins
]

# Pattern-based for localhost with any port
CORS_ALLOWED_ORIGIN_REGEXES = [
    r"^http://localhost:\d+$",
    r"^http://127\.0\.0\.1:\d+$",
]
```

**Production** (`backend/config/settings/production.py`):

```python
# Static origins
CORS_ALLOWED_ORIGINS = [
    "https://editor.yourdomain.com",
    # ... other origins
]

# Pattern-based CORS for Cloud Run (already configured)
CORS_ALLOWED_ORIGIN_REGEXES = [
    r"^https://.*\.run\.app$",
]

# Custom domain pattern (if using custom domain mapped to Cloud Run)
CORS_ALLOWED_ORIGIN_REGEXES.append(
    r"^https://.*\.yourdomain\.com$"
)
```

> **Note**: For Cloud Run deployments, pattern-based CORS is recommended. See [Dynamic CORS Handling](https://github.com/CardSorting/decentralized_compute_cluster/blob/main/docs/integration/DYNAMIC_CORS_HANDLING.md) for details.

## Health Checks

The Nginx configuration includes a health check endpoint:

```bash
curl https://editor.yourdomain.com/health
# Should return: healthy
```

## Monitoring

### 1. Uptime Monitoring

Use services like:
- UptimeRobot
- Pingdom
- StatusCake

Monitor: `https://editor.yourdomain.com/health`

### 2. Error Tracking

Add Sentry for error tracking:

```bash
npm install @sentry/react
```

Configure in `src/main.tsx`:

```typescript
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: "YOUR_SENTRY_DSN",
  environment: import.meta.env.MODE,
});
```

### 3. Analytics

Add analytics:

```bash
npm install @vercel/analytics
```

## Performance Optimization

### 1. Enable CDN

If using Vercel/Netlify, CDN is automatic. For custom deployments:

- CloudFlare
- AWS CloudFront
- Fastly

### 2. Compression

Ensure gzip/brotli compression is enabled in Nginx:

```nginx
gzip on;
gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
```

### 3. Caching

Set appropriate cache headers for static assets (already configured in nginx.conf).

## Rollback Strategy

### Docker

Keep previous images:

```bash
# Tag current version
docker tag workflow-editor:latest workflow-editor:v1.0.0

# Rollback if needed
docker stop workflow-editor
docker rm workflow-editor
docker run -d --name workflow-editor workflow-editor:v1.0.0
```

### Vercel/Netlify

Use built-in rollback features in the dashboard.

## Troubleshooting

### CORS Errors

1. **For Cloud Run**: Verify pattern-based CORS is enabled:
   ```python
   CORS_ALLOWED_ORIGIN_REGEXES = [
       r"^https://.*\.run\.app$",
   ]
   ```

2. **For static domains**: Check Django `CORS_ALLOWED_ORIGINS` includes your exact domain
3. Verify `CSRF_TRUSTED_ORIGINS` (for session-based auth only)
4. Check browser console for specific errors
5. Test preflight request:
   ```bash
   curl -H "Origin: https://editor.yourdomain.com" \
        -H "Access-Control-Request-Method: POST" \
        -X OPTIONS \
        https://yourdomain.com/api/workflows/node-types/
   ```
   
   Should return CORS headers including:
   - `Access-Control-Allow-Origin: https://editor.yourdomain.com`
   - `Access-Control-Allow-Methods: POST, GET, DELETE, PUT, OPTIONS`

### 502 Bad Gateway

1. Check backend is running
2. Verify proxy_pass URL in Nginx
3. Check backend logs

### SSL Issues

1. Verify certificate: `sudo certbot certificates`
2. Renew if needed: `sudo certbot renew`
3. Check Nginx SSL configuration

### Build Failures

1. Clear cache: `rm -rf node_modules dist && npm install`
2. Check Node version: `node -v` (should be 18+)
3. Review build logs

## Continuous Deployment

### GitHub Actions Example

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy Workflow Editor

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        working-directory: ./workflow-editor
        run: npm ci
      
      - name: Build
        working-directory: ./workflow-editor
        run: npm run build
        env:
          VITE_API_BASE_URL: ${{ secrets.API_BASE_URL }}
      
      - name: Deploy to Server
        uses: easingthemes/ssh-deploy@v2
        env:
          SSH_PRIVATE_KEY: ${{ secrets.SSH_PRIVATE_KEY }}
          SOURCE: "workflow-editor/dist/"
          REMOTE_HOST: ${{ secrets.REMOTE_HOST }}
          REMOTE_USER: ${{ secrets.REMOTE_USER }}
          TARGET: "/var/www/workflow-editor"
```

## Security Checklist

- [ ] HTTPS enabled
- [ ] CORS configured correctly
- [ ] CSRF protection enabled
- [ ] Security headers set (X-Frame-Options, etc.)
- [ ] Environment variables not exposed in build
- [ ] Regular dependency updates
- [ ] Rate limiting on backend APIs
- [ ] Authentication working properly

## Post-Deployment

1. Test all features:
   - [ ] Node palette loads
   - [ ] Can add nodes
   - [ ] Can connect nodes
   - [ ] Can edit properties
   - [ ] Can execute workflows
   - [ ] Can export workflows

2. Monitor for errors:
   - [ ] Check browser console
   - [ ] Check backend logs
   - [ ] Monitor error tracking (Sentry)

3. Performance:
   - [ ] Page load time < 2s
   - [ ] Time to interactive < 3s
   - [ ] Lighthouse score > 90

## Support

For issues:
1. Check logs: `docker logs workflow-editor`
2. Review Nginx logs: `/var/log/nginx/error.log`
3. Test API connectivity: `curl https://yourdomain.com/api/workflows/node-types/`

## Maintenance

### Regular Tasks

- Weekly: Check for security updates (`npm audit`)
- Monthly: Update dependencies (`npm update`)
- Quarterly: Review and optimize bundle size
- As needed: SSL certificate renewal (automatic with certbot)

## Cost Estimates

### Vercel/Netlify
- Free tier: Usually sufficient
- Pro: ~$20/month (if needed)

### Self-hosted
- VPS: $5-20/month (shared with backend)
- Domain: ~$12/year
- SSL: Free (Let's Encrypt)
- CDN: Optional, $0-50/month

## Scaling

For high traffic:

1. **CDN**: Cache static assets
2. **Multiple instances**: Load balance with Nginx
3. **Separate server**: Dedicated server for frontend
4. **Edge deployment**: Vercel/Netlify automatically handles this

---

Last updated: November 2025

