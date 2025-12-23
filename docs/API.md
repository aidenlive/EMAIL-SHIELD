# Email Shield API Documentation

## Overview

The Email Shield Service provides a simple HTTP API for detecting disposable/temporary email domains. It acts as a shared validation layer for all applications requiring email validation.

## Base URL

```
http://localhost:3000
```

## Endpoints

### Check Email Domain

Validates whether an email domain is disposable.

```
GET /email-shield
```

#### Query Parameters

| Parameter | Type   | Required | Description                                    |
|-----------|--------|----------|------------------------------------------------|
| input     | string | Yes      | Email address or domain to validate            |

#### Response

```json
{
  "is_valid": true
}
```

| Field    | Type    | Description                                         |
|----------|---------|-----------------------------------------------------|
| is_valid | boolean | `true` if domain is NOT disposable, `false` if it is |
| error    | string  | Error message (only present on failure)             |

#### Examples

**Valid domain (not disposable):**
```bash
curl "http://localhost:3000/email-shield?input=gmail.com"
# Response: {"is_valid":true}
```

**Disposable domain:**
```bash
curl "http://localhost:3000/email-shield?input=mailinator.com"
# Response: {"is_valid":false}
```

**Full email address:**
```bash
curl "http://localhost:3000/email-shield?input=user@tempmail.com"
# Response: {"is_valid":false}
```

#### Response Codes

| Code | Description                        |
|------|------------------------------------|
| 200  | Success                            |
| 400  | Bad request (missing/invalid input)|
| 401  | Unauthorized (API key required)    |
| 403  | Forbidden (invalid API key)        |
| 429  | Rate limit exceeded                |
| 500  | Internal server error              |

---

### Health Check

Check service health and status.

```
GET /health
```

#### Response

```json
{
  "status": "healthy",
  "initialized": true,
  "domainCount": 1500,
  "failSafeMode": "allow",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

### Ready Check

Kubernetes-style readiness probe.

```
GET /ready
```

#### Response

- `200 OK` - Service is ready
- `503 Service Unavailable` - Service is not ready

---

### Service Info

Get service information and available endpoints.

```
GET /
```

#### Response

```json
{
  "service": "email-shield",
  "version": "1.0.0",
  "description": "Disposable email domain detection service",
  "endpoints": {
    "validate": "GET /email-shield?input=<domain-or-email>",
    "health": "GET /health",
    "ready": "GET /ready"
  }
}
```

---

## Authentication (Optional)

When `API_KEY` is configured, requests must include an API key.

### Header Options

**Bearer Token:**
```
Authorization: Bearer your-api-key
```

**X-API-Key Header:**
```
X-API-Key: your-api-key
```

### Example

```bash
curl -H "X-API-Key: your-api-key" \
  "http://localhost:3000/email-shield?input=example.com"
```

---

## Rate Limiting (Optional)

When rate limiting is enabled, responses include rate limit headers:

| Header                | Description                          |
|-----------------------|--------------------------------------|
| X-RateLimit-Limit     | Maximum requests per window          |
| X-RateLimit-Remaining | Remaining requests in current window |
| X-RateLimit-Reset     | Seconds until window resets          |

When limit is exceeded, a `429 Too Many Requests` response is returned with a `Retry-After` header.

---

## Fail-Safe Behavior

The service supports configurable fail-safe behavior for error scenarios:

| Mode   | Behavior                                    |
|--------|---------------------------------------------|
| allow  | Returns `is_valid: true` on service errors  |
| deny   | Returns `is_valid: false` on service errors |

Configure via environment variable:
```
FAIL_SAFE_MODE=allow  # or 'deny'
```

---

## Error Responses

All error responses follow this format:

```json
{
  "is_valid": false,
  "error": "Error message describing the problem"
}
```

Common errors:

| Error Message                      | Cause                              |
|------------------------------------|------------------------------------|
| Missing required parameter: input  | No `input` query parameter         |
| Invalid email format               | Email address format is invalid    |
| Invalid domain format              | Domain format is invalid           |
| Authentication required            | API key is required but not sent   |
| Invalid API key                    | API key is incorrect               |
| Rate limit exceeded                | Too many requests                  |
| Internal server error              | Service encountered an error       |

---

## CORS

Cross-Origin Resource Sharing (CORS) is enabled by default, allowing requests from any origin.

---

## Input Normalization

The service automatically normalizes inputs:

- Converts to lowercase
- Handles IDN/Punycode domains
- Extracts domain from full email addresses
- Trims whitespace
- Removes trailing dots (FQDN format)

---

## Performance

- **Lookup Time**: O(1) using in-memory Set
- **Typical Response**: < 5ms
- **Cold Start**: < 100ms
- **Memory Usage**: ~50-100MB depending on domain count
