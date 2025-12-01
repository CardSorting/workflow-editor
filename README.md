# Workflow Editor - Modern Node-Based Interface

A modern, standalone workflow editor for ComfyUI built with React, TypeScript, and React Flow.

## Features

- 🎨 **Modern UI**: Built with React 18, TypeScript, and Tailwind CSS
- 🔄 **React Flow**: World-class node-based editor with smooth interactions
- 🎯 **ComfyUI Integration**: Full compatibility with ComfyUI workflow format
- 📦 **Standalone**: Runs independently from Django on separate subdomain
- 🚀 **Fast**: Vite for lightning-fast development and optimized builds
- 🎭 **Beautiful**: ComfyUI-inspired design with color-coded nodes
- 💾 **Export/Import**: Save and load workflows as JSON
- ⚡ **Execute**: Run workflows directly from the editor

## Tech Stack

- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Node Editor**: React Flow (@xyflow/react)
- **State Management**: Zustand
- **Styling**: Tailwind CSS
- **HTTP Client**: Axios
- **Icons**: Lucide React

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Django backend running on `http://localhost:8000`

### Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The editor will be available at `http://localhost:5173`

### Build for Production

```bash
npm run build
```

This creates an optimized build in the `dist/` directory.

## Configuration

### Environment Variables

Create a `.env` file in the root directory:

```env
VITE_API_BASE_URL=http://localhost:8000
```

For production:

```env
VITE_API_BASE_URL=https://yourdomain.com
```

### Vite Proxy

The Vite config includes a proxy for API requests during development:

```typescript
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:8000',
      changeOrigin: true,
    },
  },
}
```

## Project Structure

```
workflow-editor/
├── src/
│   ├── components/
│   │   ├── nodes/
│   │   │   └── ComfyNode.tsx          # Custom node component
│   │   ├── panels/
│   │   │   ├── NodePalette.tsx        # Left sidebar
│   │   │   ├── PropertiesPanel.tsx    # Right sidebar
│   │   │   └── Toolbar.tsx            # Top toolbar
│   │   ├── ui/
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   └── Select.tsx
│   │   └── Editor.tsx                 # Main editor component
│   ├── services/
│   │   └── api.ts                     # API client
│   ├── stores/
│   │   └── flowStore.ts               # Zustand store
│   ├── types/
│   │   └── comfyui.ts                 # TypeScript types
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── public/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
└── README.md
```

## Usage

### Adding Nodes

1. Browse the node palette on the left
2. Click any node type to add it to the canvas
3. Nodes are color-coded by category:
   - **Blue**: Loaders
   - **Purple**: Samplers
   - **Green**: CLIP/Text
   - **Orange**: VAE
   - **Pink**: Image processing
   - **Red**: Save/Output

### Connecting Nodes

1. Click and drag from an output handle (right side)
2. Connect to an input handle (left side)
3. Connections are validated based on type compatibility

### Editing Properties

1. Click a node to select it
2. The properties panel on the right shows editable fields
3. Connection-based inputs are handled via edges (not shown in properties)

### Executing Workflows

1. Build your workflow by adding and connecting nodes
2. Click the **Execute** button in the toolbar
3. The workflow is validated and sent to the Django backend
4. Results are returned upon completion

### Exporting Workflows

Click the **Export** button to download your workflow as JSON.

## Authentication

The workflow editor implements **industry-standard JWT authentication** following OWASP best practices and modern security standards.

### Industry-Standard Security Features

- **JWT Token Decoding & Validation**: Client-side structure validation and expiration checking from JWT payload
- **Refresh Token Rotation**: Handles backend token rotation automatically (backend rotates refresh tokens)
- **Memory-Based Storage**: Production uses in-memory storage (most secure, cleared on refresh)
- **Token Expiration from Payload**: Extracts expiration directly from JWT `exp` claim (no separate storage)
- **Refresh Rate Limiting**: Prevents refresh token abuse (max 1 refresh per minute, 3 max attempts)
- **HTTPS Enforcement**: Requires HTTPS in production for all auth operations
- **Token Revocation Detection**: Detects and handles blacklisted tokens
- **Request Deduplication**: Prevents multiple simultaneous refresh calls
- **Secure Context Validation**: Validates secure context (HTTPS) before operations

### Storage Strategy

The authentication service uses a tiered storage approach:

1. **Production**: Memory storage (cleared on page refresh) - Maximum security
2. **Development**: sessionStorage (cleared when tab closes) - Good security with convenience
3. **Fallback**: localStorage (if sessionStorage unavailable)

**Why Memory Storage?**
- Not accessible to JavaScript (XSS protection)
- Cleared automatically on page refresh
- No persistence across sessions
- Industry best practice for sensitive tokens

### Getting a JWT Token

**Option 1: Programmatic Login (Recommended)**
```typescript
import { authService } from './services/auth';

try {
  const { user, tokens } = await authService.login(username, password);
  // Tokens automatically stored securely
  console.log('Logged in as:', user.username);
} catch (error) {
  console.error('Login failed:', error);
}
```

**Option 2: Direct API Login**
```javascript
const response = await fetch('/api/auth/login/', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, password }),
});

const { tokens } = await response.json();
authService.setTokens(tokens.access, tokens.refresh);
```

### Token Management

**Automatic Features:**
- ✅ Token expiration extracted from JWT payload (`exp` claim)
- ✅ Automatic refresh 5 minutes before expiration
- ✅ Refresh token rotation handling (backend rotates tokens)
- ✅ Failed request retry after token refresh
- ✅ Token revocation detection (blacklisted tokens)

**Manual Operations:**
```typescript
// Check authentication
if (authService.isAuthenticated()) {
  // Get user info
  const user = await authService.getCurrentUser();
  
  // Get token payload
  const payload = authService.getTokenPayload();
  console.log('User ID:', payload?.user_id);
  
  // Get time until expiry
  const msUntilExpiry = authService.getTimeUntilExpiry();
}

// Logout
await authService.logout();
```

### Security Measures

1. **HTTPS Enforcement**: All auth operations require HTTPS in production
2. **Rate Limiting**: Refresh attempts limited to prevent abuse
3. **Token Validation**: JWT structure and expiration validated before use
4. **Secure Storage**: Memory-based storage in production
5. **Token Rotation**: Handles refresh token rotation from backend
6. **Revocation Detection**: Detects blacklisted tokens

### API Integration

All API requests automatically:
- Include JWT token: `Authorization: Bearer <token>`
- Refresh expired tokens before request
- Retry failed requests after refresh
- Handle token revocation gracefully

**Example Flow:**
1. Request made with expired token
2. Request fails with 401
3. Token automatically refreshed
4. Original request retried with new token
5. User experience is seamless

### Anonymous Users

Requests without tokens work but are treated as anonymous users with stricter IP-based rate limits. Authentication is recommended for better rate limits and features.

## API Integration

The editor communicates with the Django backend via these endpoints:

- `GET /api/workflows/node-types/` - Fetch available node types
- `POST /api/workflows/validate/` - Validate workflow structure
- `POST /api/workflows/execute-visual/` - Execute workflow (requires authentication for user identification)
- `POST /api/workflows/convert/visual-to-comfy/` - Convert formats
- `GET /api/workflows/task-status/<task_id>/` - Get workflow execution status

### CORS Configuration

The backend uses **pattern-based CORS** for on-demand Cloud Run deployments. This automatically allows all Cloud Run services (*.run.app) to access the API.

#### For Cloud Run Deployments (Recommended)

The backend automatically allows all Cloud Run origins matching the pattern `*.run.app`:

```python
# backend/config/settings/production.py
# Pattern-based CORS for Cloud Run (automatically configured)
CORS_ALLOWED_ORIGIN_REGEXES = [
    r"^https://.*\.run\.app$",  # All Cloud Run services
]

CORS_ALLOW_CREDENTIALS = True
```

No additional configuration needed for Cloud Run deployments - your workflow-editor will work automatically!

#### For Static Deployments

If deploying to a static domain (not Cloud Run), add your domain to static origins:

```python
# backend/config/settings/production.py
CORS_ALLOWED_ORIGINS = [
    "https://editor.yourdomain.com",  # Your static domain
]
```

See [Dynamic CORS Handling](https://github.com/CardSorting/decentralized_compute_cluster/blob/main/docs/integration/DYNAMIC_CORS_HANDLING.md) for more details.

## Deployment

### Development

```bash
npm run dev
```

### Production Build

```bash
npm run build
```

### Deployment Options

**Recommended: Google Cloud Run** (Serverless, automatic scaling)

See [Deploy to Cloud Run](../decentralized_compute_cluster/docs/tasks/03-deploy/DEPLOY_TO_CLOUDRUN.md) for complete Cloud Run deployment guide.

**Alternative Options:**

- **Docker + Nginx** (self-hosted)
- **Vercel** (instant deployment, automatic CDN)
- **Netlify** (instant deployment, automatic CDN)
- **CloudFront** (AWS)
- **Caddy** (easier configuration)

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment instructions.

### Nginx Configuration Example

```nginx
server {
    listen 80;
    server_name editor.yourdomain.com;
    
    root /var/www/workflow-editor/dist;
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

## Development Tips

### Hot Module Replacement

Vite provides instant HMR - changes appear immediately without full reload.

### TypeScript

Full TypeScript support with strict type checking. Types are defined in `src/types/comfyui.ts`.

### Debugging

- React DevTools for component inspection
- Redux DevTools compatible with Zustand
- Browser console for API calls and errors

### Code Quality

```bash
# Lint
npm run lint

# Type check
npm run build
```

## Troubleshooting

### CORS Errors

Ensure Django CORS settings include your editor domain.

### Node Types Not Loading

1. Check Django backend is running
2. Verify API endpoint returns data
3. Check browser console for errors

### Workflow Execution Fails

1. Validate workflow structure
2. Check all required inputs are filled
3. Verify ComfyUI is accessible from Django backend

## Roadmap

- [ ] Workflow save/load to database
- [ ] Workflow templates library
- [ ] Keyboard shortcuts
- [ ] Undo/redo functionality
- [ ] Dark mode toggle
- [ ] Collaborative editing (WebSocket)
- [ ] Mobile-responsive design
- [ ] AI-assisted workflow building

## License

Same as parent project (AIDreamBees)

## Contributing

See main project README for contribution guidelines.
