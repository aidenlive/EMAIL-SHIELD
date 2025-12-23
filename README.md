# Email Shield Service

A standalone, self-hosted disposable email domain detection service. Provides a simple, fast, and reliable API for validating email domains across all your applications.

## Features

- 🚀 **Fast** - O(1) in-memory domain lookup
- 🔒 **Secure** - Optional API key authentication
- 📊 **Scalable** - Stateless, horizontally scalable
- 🐳 **Containerized** - Docker-ready deployment
- ☁️ **Cloud-native** - Supports Cloud Run, Fly.io, Railway, Coolify
- 🔧 **Configurable** - Environment-based configuration
- 🛡️ **Fail-safe** - Configurable behavior on errors

## Quick Start

```bash
# Install dependencies
npm install

# Build the domain database
npm run build

# Start the server
npm start

# Or run in development mode
npm run dev
```

## API Usage

```bash
# Check if a domain is disposable
curl "http://localhost:3000/email-shield?input=mailinator.com"
# Response: {"is_valid":false}

curl "http://localhost:3000/email-shield?input=gmail.com"
# Response: {"is_valid":true}

# Full email address works too
curl "http://localhost:3000/email-shield?input=user@tempmail.com"
# Response: {"is_valid":false}
```

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /email-shield?input=<domain>` | Validate domain |
| `GET /health` | Health check |
| `GET /ready` | Readiness check |
| `GET /` | Service info |

## Response Format

```json
{
  "is_valid": true
}
```

- `is_valid: true` - Domain is NOT disposable (valid)
- `is_valid: false` - Domain IS disposable (blocked)

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | Server port |
| `HOST` | 0.0.0.0 | Server host |
| `FAIL_SAFE_MODE` | allow | Error behavior (allow/deny) |
| `API_KEY` | - | Optional API key |
| `RATE_LIMIT_ENABLED` | false | Enable rate limiting |
| `LOG_LEVEL` | info | Log level |

## Docker

```bash
# Build
docker build -t email-shield .

# Run
docker run -d -p 3000:3000 email-shield

# With Docker Compose
cd docker && docker-compose up -d
```

## Updating Domain Lists

```bash
# Fetch latest domains from public sources
npm run update-domains

# Merge with existing list
npm run merge-domains

# Rebuild compiled database
npm run build
```

## Project Structure

```
├── src/
│   ├── handler/         # Request handlers
│   ├── domains/         # Domain datasets
│   ├── middleware/      # Auth & rate limiting
│   ├── utils/           # Utilities
│   ├── config.ts        # Configuration
│   └── index.ts         # Entry point
├── scripts/             # Build & update scripts
├── docker/              # Docker configurations
├── docs/                # Documentation
└── examples/            # Integration examples
```

## Documentation

- [API Reference](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Integration Guide](docs/INTEGRATION.md)

## Integration Examples

See the [examples](examples/) directory for integration samples:
- cURL commands
- Node.js/TypeScript client
- Express.js middleware
- Python client

## Deployment Targets

- Google Cloud Run
- Fly.io
- Railway
- Coolify
- Kubernetes
- Any Docker-compatible platform

## License

MIT
