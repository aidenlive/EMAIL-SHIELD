# Email Shield Deployment Guide

## Overview

This guide covers deployment options for the Email Shield Service across various platforms.

## Prerequisites

- Node.js 18+ (for local development)
- Docker (for containerized deployment)
- Git

## Local Development

```bash
# Install dependencies
npm install

# Build the domain database
npm run build

# Start development server with hot-reload
npm run dev

# Or start production server
npm start
```

---

## Docker Deployment

### Build and Run

```bash
# Build the image
docker build -t email-shield .

# Run the container
docker run -d \
  --name email-shield \
  -p 3000:3000 \
  -e FAIL_SAFE_MODE=allow \
  email-shield
```

### Docker Compose

```bash
cd docker
docker-compose up -d
```

---

## Google Cloud Run

### Prerequisites
- Google Cloud SDK installed
- Project configured

### Deploy

```bash
# Build and push to Container Registry
gcloud builds submit --tag gcr.io/PROJECT_ID/email-shield

# Deploy to Cloud Run
gcloud run deploy email-shield \
  --image gcr.io/PROJECT_ID/email-shield \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 128Mi \
  --cpu 1 \
  --min-instances 0 \
  --max-instances 10 \
  --set-env-vars "FAIL_SAFE_MODE=allow,LOG_LEVEL=info"
```

### Cloud Run Configuration

```yaml
# cloud-run-service.yaml
apiVersion: serving.knative.dev/v1
kind: Service
metadata:
  name: email-shield
spec:
  template:
    metadata:
      annotations:
        autoscaling.knative.dev/minScale: "0"
        autoscaling.knative.dev/maxScale: "10"
    spec:
      containerConcurrency: 80
      timeoutSeconds: 30
      containers:
        - image: gcr.io/PROJECT_ID/email-shield
          resources:
            limits:
              memory: 128Mi
              cpu: "1"
          env:
            - name: FAIL_SAFE_MODE
              value: allow
```

---

## Fly.io

### Prerequisites
- Fly CLI installed (`flyctl`)
- Fly account configured

### Configuration

Create `fly.toml`:

```toml
app = "email-shield"
primary_region = "iad"

[build]
  dockerfile = "Dockerfile"

[env]
  PORT = "8080"
  FAIL_SAFE_MODE = "allow"
  LOG_LEVEL = "info"

[http_service]
  internal_port = 8080
  force_https = true
  auto_stop_machines = true
  auto_start_machines = true
  min_machines_running = 0

[[services]]
  protocol = "tcp"
  internal_port = 8080

  [[services.ports]]
    port = 80
    handlers = ["http"]

  [[services.ports]]
    port = 443
    handlers = ["tls", "http"]

  [[services.http_checks]]
    interval = "30s"
    timeout = "5s"
    path = "/health"

[[vm]]
  cpu_kind = "shared"
  cpus = 1
  memory_mb = 256
```

### Deploy

```bash
# Launch new app
fly launch

# Deploy updates
fly deploy

# View logs
fly logs

# Scale
fly scale count 3
```

---

## Railway

### Prerequisites
- Railway CLI or connect GitHub repository

### Configuration

Create `railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": {
    "builder": "DOCKERFILE",
    "dockerfilePath": "Dockerfile"
  },
  "deploy": {
    "numReplicas": 1,
    "healthcheckPath": "/health",
    "healthcheckTimeout": 30,
    "restartPolicyType": "ON_FAILURE"
  }
}
```

### Environment Variables

Set in Railway dashboard:
- `PORT` = `3000` (Railway provides this)
- `FAIL_SAFE_MODE` = `allow`
- `LOG_LEVEL` = `info`

---

## Coolify

### Self-Hosted Deployment

1. Access your Coolify dashboard
2. Create new resource > Docker Compose
3. Paste the following:

```yaml
version: '3.8'

services:
  email-shield:
    build:
      context: https://github.com/your-org/email-shield.git
      dockerfile: Dockerfile
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - FAIL_SAFE_MODE=allow
    healthcheck:
      test: ["CMD", "wget", "-q", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
```

---

## Kubernetes

### Deployment

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: email-shield
  labels:
    app: email-shield
spec:
  replicas: 3
  selector:
    matchLabels:
      app: email-shield
  template:
    metadata:
      labels:
        app: email-shield
    spec:
      containers:
        - name: email-shield
          image: email-shield:latest
          ports:
            - containerPort: 3000
          env:
            - name: NODE_ENV
              value: production
            - name: FAIL_SAFE_MODE
              value: allow
          resources:
            requests:
              memory: "64Mi"
              cpu: "100m"
            limits:
              memory: "128Mi"
              cpu: "500m"
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 30
          readinessProbe:
            httpGet:
              path: /ready
              port: 3000
            initialDelaySeconds: 5
            periodSeconds: 10
```

### Service

```yaml
# k8s/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: email-shield
spec:
  selector:
    app: email-shield
  ports:
    - protocol: TCP
      port: 80
      targetPort: 3000
  type: ClusterIP
```

### Horizontal Pod Autoscaler

```yaml
# k8s/hpa.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: email-shield
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: email-shield
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
```

---

## Edge Deployment (Cloudflare Workers)

For edge deployment, a separate adapter is needed. Create `src/edge.ts`:

```typescript
import { Hono } from 'hono';
// Edge-compatible implementation
export default app;
```

Deploy with Wrangler:
```bash
npx wrangler publish
```

---

## Environment Variables Reference

| Variable                 | Default   | Description                          |
|--------------------------|-----------|--------------------------------------|
| `PORT`                   | 3000      | Server port                          |
| `HOST`                   | 0.0.0.0   | Server host                          |
| `NODE_ENV`               | production| Environment mode                     |
| `FAIL_SAFE_MODE`         | allow     | Error behavior (allow/deny)          |
| `LOG_LEVEL`              | info      | Log level (debug/info/warn/error)    |
| `API_KEY`                | -         | Optional API key for auth            |
| `RATE_LIMIT_ENABLED`     | false     | Enable rate limiting                 |
| `RATE_LIMIT_MAX_REQUESTS`| 100       | Max requests per window              |
| `RATE_LIMIT_WINDOW_MS`   | 60000     | Rate limit window (ms)               |

---

## Health Monitoring

The service exposes health endpoints compatible with most orchestration platforms:

- `GET /health` - Full health check with status details
- `GET /ready` - Simple readiness check (200/503)
- `GET /healthz` - Kubernetes-style health alias
- `GET /readyz` - Kubernetes-style ready alias

---

## Scaling Recommendations

| Traffic Level | Replicas | Memory | CPU   |
|---------------|----------|--------|-------|
| Low (<100 rps)| 1-2      | 64Mi   | 0.1   |
| Medium        | 2-5      | 128Mi  | 0.5   |
| High (>1000)  | 5-10     | 256Mi  | 1.0   |

The service is stateless and horizontally scalable.
