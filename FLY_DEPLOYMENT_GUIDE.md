# Workflow Editor - Fly.io Deployment Guide

This guide will help you deploy the workflow-editor to Fly.io on the subdomain `workflow.dreambeesai.com`.

## Prerequisites

1. **Install flyctl**: Download and install the Fly.io CLI
   ```bash
   curl -L https://fly.io/install.sh | sh
   ```

2. **Login to Fly.io**: Create an account and login
   ```bash
   flyctl auth login
   ```

3. **Domain Access**: You need DNS access to `dreambeesai.com` to configure the subdomain

4. **Backend Running**: Ensure your Django backend is deployed and accessible (e.g., `https://dreambeesai.com` or `https://aidreambees-backend.fly.dev`)

## Quick Deployment

### Step 1: Create Fly.io App

Navigate to the workflow-editor directory and create a new Fly.io app:

```bash
cd workflow-editor
flyctl apps create workflow-editor --org personal
```

**Note**: Replace `personal` with your Fly.io organization name if different.

### Step 2: Create fly.toml Configuration

Create a `fly.toml` file in the `workflow-editor` directory:

```toml
app = "workflow-editor"
primary_region = "iad"  # Washington DC - good for US East Coast

[build]
  dockerfile = "Dockerfile"

[env]
  # API base URL will be set as a secret

[http_service]
  internal_port = 80
  force_https = true
  auto_stop_machines = true
  auto_start_machines = true
  min_machines_running = 1
  processes = ["app"]

  [[http_service.checks]]
    grace_period = "10s"
    interval = "30s"
    method = "GET"
    timeout = "5s"
    path = "/health"
    protocol = "http"
    tls_skip_verify = false

[[vm]]
  cpu_kind = "shared"
  cpus = 1
  memory_mb = 256
  swap_size_mb = 128

[deploy]
  strategy = "rolling"
  max_unavailable = 1

# Process definition
[[processes]]
  app = "nginx -g 'daemon off;'"
```

### Step 3: Set Environment Variables

Set the API base URL secret (replace with your actual backend URL):

```bash
# If backend is on dreambeesai.com
flyctl secrets set VITE_API_BASE_URL="https://dreambeesai.com" --app workflow-editor

# OR if backend is on Fly.io
flyctl secrets set VITE_API_BASE_URL="https://aidreambees-backend.fly.dev" --app workflow-editor
```

**Important**: Fly.io secrets are automatically available as environment variables during the build process. Vite will automatically pick up any environment variables prefixed with `VITE_` during build, so the current Dockerfile should work without modification.

### Step 4: Create .env.production File (Recommended)

For the most reliable build, create a `.env.production` file locally before deploying:

```bash
# Option 1: Copy from example file
cp .env.production.example .env.production

# Option 2: Create manually
echo "VITE_API_BASE_URL=https://dreambeesai.com" > .env.production
```

**Note**: 
- The `.env.production` file is already in `.gitignore` and won't be committed
- See `.env.production.example` for a template with documentation
- The API URL is typically not sensitive, but you can customize it per environment

The Dockerfile will copy this file during build, and Vite will use it automatically.

### Step 5: Deploy the Application

Deploy the workflow-editor:

```bash
flyctl deploy --app workflow-editor
```

### Step 6: Configure Custom Domain

Add your custom domain to the Fly.io app:

```bash
flyctl certs add workflow.dreambeesai.com --app workflow-editor
```

This will provide you with DNS records to add. You'll need to add a CNAME record:

```
Type: CNAME
Name: workflow
Value: workflow-editor.fly.dev
TTL: 3600
```

**Note**: Fly.io will provide the exact DNS configuration when you run the certs command.

### Step 7: Verify DNS Configuration

After adding the DNS record, verify it's configured correctly:

```bash
flyctl certs show workflow.dreambeesai.com --app workflow-editor
```

Wait for the certificate to be issued (usually takes a few minutes).

### Step 8: Test the Deployment

Once the certificate is issued, test the deployment:

```bash
# Test health endpoint
curl https://workflow.dreambeesai.com/health

# Should return: healthy
```

Visit `https://workflow.dreambeesai.com` in your browser to verify the application loads correctly.

## Alternative Approaches

### Option 1: Using Fly.io Secrets (Simplest)

Fly.io secrets are automatically available as environment variables during the build process. Simply set the secret and deploy:

```bash
flyctl secrets set VITE_API_BASE_URL="https://dreambeesai.com" --app workflow-editor
flyctl deploy --app workflow-editor
```

Vite will automatically pick up the `VITE_API_BASE_URL` environment variable during build. No Dockerfile changes needed.

### Option 2: Using .env.production File (Most Reliable)

Create a `.env.production` file before deploying. You can copy from the example file:

```bash
cp .env.production.example .env.production
# Then edit .env.production with your actual backend URL
```

This is the most reliable approach as it ensures the variable is always available during build. See `.env.production.example` for documentation and examples.

### Option 3: Local Build and Push

If you prefer to build locally and push the image:

```bash
# Build locally
docker build -t workflow-editor:latest .

# Tag for Fly.io registry
docker tag workflow-editor:latest registry.fly.io/workflow-editor:latest

# Push to Fly.io
flyctl deploy --app workflow-editor --image registry.fly.io/workflow-editor:latest
```

**Note**: Make sure to set `VITE_API_BASE_URL` as an environment variable when building locally, or create `.env.production` before building.

## Backend Configuration

Update your Django backend to allow requests from the new workflow editor subdomain. The backend uses environment variables for configuration, so you can update settings via Fly.io secrets.

### Option 1: Update via Fly.io Secrets (Recommended)

If your backend is deployed on Fly.io, update the secrets:

```bash
# Update ALLOWED_HOSTS (comma-separated list)
# Note: The backend already includes 'dreambeesai.com' and '.fly.dev' wildcard in code
flyctl secrets set ALLOWED_HOSTS="dreambeesai.com,workflow.dreambeesai.com,www.dreambeesai.com,api.dreambeesai.com" --app aidreambees-backend

# Update CORS_ALLOWED_ORIGINS (comma-separated list of full URLs)
# Note: For Cloud Run deployments, pattern-based CORS is used instead
flyctl secrets set CORS_ALLOWED_ORIGINS="https://workflow.dreambeesai.com,https://dreambeesai.com,https://www.dreambeesai.com" --app aidreambees-backend
```

**Note**: 
- The backend's `production.py` already includes `dreambeesai.com` and `.fly.dev` domains in `ALLOWED_HOSTS` by default
- **For Cloud Run deployments**: Pattern-based CORS automatically allows all `*.run.app` domains - no configuration needed!
- **For Fly.io/static deployments**: Update `CORS_ALLOWED_ORIGINS` as shown above

### Option 2: Update Code Directly

If you prefer to hardcode the settings or your backend isn't on Fly.io, update the Django settings files:

#### Update CORS Settings

**For Cloud Run Deployments** (Recommended):

The backend already includes pattern-based CORS:

```python
# backend/config/settings/production.py
# Pattern-based CORS for Cloud Run (automatically configured)
CORS_ALLOWED_ORIGIN_REGEXES = [
    r"^https://.*\.run\.app$",  # All Cloud Run services
]
```

**For Static Domain Deployments**:

In `backend/config/settings/production.py`, add the workflow editor domain:

```python
# Static origins
CORS_ALLOWED_ORIGINS.extend([
    'https://dreambees.vercel.app',
    'https://www.dreambeesai.com',
    'https://dreambeesai.com',
    'https://api.dreambeesai.com',
    'https://aidreambees-frontend.fly.dev',
    'https://workflow.dreambeesai.com',  # Add workflow editor subdomain
])

# Pattern-based CORS for Cloud Run (already configured)
CORS_ALLOWED_ORIGIN_REGEXES = [
    r"^https://.*\.run\.app$",
]
```

#### Update CSRF Trusted Origins

In `backend/config/settings/base.py`, add the workflow editor domain to `CSRF_TRUSTED_ORIGINS`:

```python
# CSRF Trusted Origins (for workflow editor)
CSRF_TRUSTED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://workflow.dreambeesai.com",  # Add workflow editor subdomain
    # Add other production domains as needed
]
```

**Note**: `ALLOWED_HOSTS` already includes `dreambeesai.com` and `.fly.dev` wildcard in `production.py`, so `workflow.dreambeesai.com` should be covered. However, if you want to be explicit, you can add it to the `ALLOWED_HOSTS` list in `production.py`:

```python
ALLOWED_HOSTS.extend([
    '.fly.dev',
    '.onrender.com',
    'localhost',
    '127.0.0.1',
    'dreambeesai.com',
    'www.dreambeesai.com',
    'api.dreambeesai.com',
    'workflow.dreambeesai.com',  # Add workflow editor subdomain
])
```

### Verify Configuration

After updating the configuration, verify the settings are correct:

```bash
# SSH into the backend container
flyctl ssh console --app aidreambees-backend

# Check environment variables
env | grep -E "ALLOWED_HOSTS|CORS_ALLOWED_ORIGINS"

# Or check Django settings (if you have shell access)
python manage.py shell
>>> from django.conf import settings
>>> print(settings.ALLOWED_HOSTS)
>>> print(settings.CORS_ALLOWED_ORIGINS)
>>> print(settings.CSRF_TRUSTED_ORIGINS)
```

### Restart Backend

After updating secrets or code, restart the backend:

```bash
# If using Fly.io secrets
flyctl secrets list --app aidreambees-backend  # Verify secrets
flyctl deploy --app aidreambees-backend  # Redeploy to apply changes

# Or restart the app
flyctl apps restart --app aidreambees-backend
```

### Test CORS Configuration

Test that CORS is working correctly:

```bash
# Test CORS preflight request
curl -X OPTIONS \
  -H "Origin: https://workflow.dreambeesai.com" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: authorization,content-type" \
  https://dreambeesai.com/api/workflows/node-types/

# Should return CORS headers including:
# Access-Control-Allow-Origin: https://workflow.dreambeesai.com
```

### Troubleshooting CORS Issues

If you encounter CORS errors:

1. **Check browser console** for specific CORS error messages
2. **Verify CORS_ALLOWED_ORIGINS** includes the exact origin (including `https://`)
3. **Check CSRF_TRUSTED_ORIGINS** if you're using session-based authentication
4. **Verify backend logs** for CORS-related errors:
   ```bash
   flyctl logs --app aidreambees-backend | grep -i cors
   ```
5. **Test API endpoint directly**:
   ```bash
   curl -H "Origin: https://workflow.dreambeesai.com" \
        -H "Authorization: Bearer YOUR_TOKEN" \
        https://dreambeesai.com/api/workflows/node-types/
   ```

## Post-Deployment Checklist

- [ ] Application loads at `https://workflow.dreambeesai.com`
- [ ] Health check endpoint works: `https://workflow.dreambeesai.com/health`
- [ ] Can login to the application
- [ ] API calls to backend work correctly
- [ ] Node palette loads
- [ ] Can create and edit workflows
- [ ] Can execute workflows
- [ ] No CORS errors in browser console
- [ ] SSL certificate is valid (check browser padlock icon)

## Monitoring and Maintenance

### View Logs

```bash
# Real-time logs
flyctl logs --app workflow-editor

# Historical logs
flyctl logs --app workflow-editor --since 1h
```

### Check App Status

```bash
flyctl status --app workflow-editor
```

### View Metrics

```bash
flyctl metrics --app workflow-editor
```

### SSH into Container

```bash
flyctl ssh console --app workflow-editor
```

## Scaling

The workflow-editor is a static site, so scaling is handled automatically by Fly.io. The current configuration:
- Uses minimal resources (256MB RAM, 1 shared CPU)
- Auto-stops when not in use
- Auto-starts when traffic arrives
- Keeps 1 machine running minimum

If you need more resources:

```bash
# Scale up memory
flyctl scale memory 512 --app workflow-editor

# Scale up CPU (if needed)
flyctl scale vm shared-cpu-2x --app workflow-editor
```

## Troubleshooting

### Build Failures

1. **Check Node version**: Ensure Dockerfile uses Node 18+
2. **Clear cache**: Try `flyctl deploy --no-cache --app workflow-editor`
3. **Check build logs**: Review output during `flyctl deploy`

### CORS Errors

1. **For Cloud Run deployments**: Verify pattern-based CORS is enabled:
   ```python
   CORS_ALLOWED_ORIGIN_REGEXES = [
       r"^https://.*\.run\.app$",
   ]
   ```

2. **For static domains**: Verify backend CORS settings include your exact domain:
   ```python
   CORS_ALLOWED_ORIGINS = [
       "https://workflow.dreambeesai.com",  # Exact match required
   ]
   ```

3. Check browser console for specific CORS error messages
4. Test preflight request:
   ```bash
   curl -H "Origin: https://workflow.dreambeesai.com" \
        -H "Access-Control-Request-Method: POST" \
        -X OPTIONS \
        https://aidreambees-backend.fly.dev/api/workflows/
   ```
3. Test API connectivity: `curl https://dreambeesai.com/api/workflows/node-types/`

### SSL Certificate Issues

1. Check DNS propagation: `dig workflow.dreambeesai.com`
2. Verify certificate status: `flyctl certs show workflow.dreambeesai.com --app workflow-editor`
3. Wait a few minutes after DNS changes for certificate issuance

### Application Not Loading

1. Check health endpoint: `curl https://workflow.dreambeesai.com/health`
2. View logs: `flyctl logs --app workflow-editor`
3. Check app status: `flyctl status --app workflow-editor`
4. Verify nginx is running: `flyctl ssh console --app workflow-editor` then `ps aux | grep nginx`

### API Connection Issues

1. Verify `VITE_API_BASE_URL` is set correctly
2. Check backend is accessible from the internet
3. Test API endpoint directly: `curl https://dreambeesai.com/api/workflows/node-types/`
4. Check browser network tab for failed requests

## Environment Variables Reference

| Variable | Description | Required | Example |
|----------|-------------|----------|---------|
| `VITE_API_BASE_URL` | Backend API base URL | Yes (for production) | `https://dreambeesai.com` |

### Setting Environment Variables

The workflow editor uses Vite, which requires environment variables to be prefixed with `VITE_` and set at **build time** (not runtime). You have three options:

#### Option 1: Fly.io Secrets (Recommended for Fly.io)

Set as a secret, which is automatically available during build:

```bash
flyctl secrets set VITE_API_BASE_URL="https://dreambeesai.com" --app workflow-editor
```

#### Option 2: .env.production File (Recommended for Local Builds)

Create `.env.production` file (copy from `.env.production.example`):

```bash
cp .env.production.example .env.production
# Edit .env.production with your backend URL
```

#### Option 3: Environment Variable During Build

Set as an environment variable when building:

```bash
VITE_API_BASE_URL=https://dreambeesai.com npm run build
```

**Note**: For local development, you can leave `VITE_API_BASE_URL` empty or unset - Vite will use the proxy configured in `vite.config.ts` to forward requests to `http://localhost:8000`.

### Example Files

- `.env.example` - Template for general use (development/production)
- `.env.production.example` - Template specifically for production builds

Both files are included in the repository and can be copied and customized for your environment.

## Cost Estimates

Fly.io pricing for the workflow-editor:
- **Free tier**: 3 shared-cpu-1x VMs with 256MB RAM
- **Paid**: ~$1.94/month per VM if exceeding free tier
- **Bandwidth**: First 100GB/month free, then $0.02/GB

The workflow-editor should fit comfortably in the free tier for most use cases.

## Security Considerations

1. **HTTPS**: Automatically enforced by Fly.io (`force_https = true`)
2. **Security Headers**: Configured in `nginx.conf` (X-Frame-Options, X-Content-Type-Options, etc.)
3. **CORS**: Properly configured on backend
4. **No Secrets in Build**: API URL can be set as secret or in `.env.production` (not committed)

## Continuous Deployment

### GitHub Actions Example

Create `.github/workflows/deploy-workflow-editor.yml`:

```yaml
name: Deploy Workflow Editor to Fly.io

on:
  push:
    branches: [main]
    paths:
      - 'workflow-editor/**'

jobs:
  deploy:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Fly.io CLI
        uses: superfly/flyctl-actions/setup-flyctl@master
      
      - name: Deploy to Fly.io
        working-directory: ./workflow-editor
        env:
          FLY_API_TOKEN: ${{ secrets.FLY_API_TOKEN }}
        run: |
          flyctl deploy --app workflow-editor --remote-only
```

Set `FLY_API_TOKEN` in your GitHub repository secrets:
1. Get token: `flyctl auth token`
2. Add to GitHub: Settings → Secrets → New secret → `FLY_API_TOKEN`

## Rollback

If you need to rollback to a previous deployment:

```bash
# List releases
flyctl releases --app workflow-editor

# Rollback to specific release
flyctl releases rollback <release-id> --app workflow-editor
```

## Support

For issues:
1. Check Fly.io documentation: https://fly.io/docs/
2. Review application logs: `flyctl logs --app workflow-editor`
3. Check Fly.io status: https://status.fly.io/
4. Verify backend is running and accessible

## Next Steps

1. Set up monitoring and alerting
2. Configure CI/CD pipeline
3. Set up staging environment (e.g., `workflow-staging.dreambeesai.com`)
4. Add error tracking (e.g., Sentry)
5. Set up analytics

---

Last updated: December 2024

