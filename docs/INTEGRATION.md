# Email Shield Integration Guide

## Overview

This guide provides integration examples for consuming the Email Shield Service from various platforms and programming languages.

## Quick Start

```bash
# Basic check
curl "http://your-email-shield:3000/email-shield?input=user@example.com"

# Response
{"is_valid":true}
```

---

## Integration Patterns

### Registration Flow

```
User enters email → Extract domain → Call Email Shield → Allow/Block registration
```

### Validation Logic

```javascript
const response = await fetch(`${EMAIL_SHIELD_URL}/email-shield?input=${email}`);
const { is_valid } = await response.json();

if (!is_valid) {
  throw new Error('Disposable email addresses are not allowed');
}
```

---

## Language Examples

### JavaScript/TypeScript

```typescript
// email-shield-client.ts
interface EmailShieldResponse {
  is_valid: boolean;
  error?: string;
}

const EMAIL_SHIELD_URL = process.env.EMAIL_SHIELD_URL || 'http://localhost:3000';

export async function validateEmail(email: string): Promise<boolean> {
  try {
    const response = await fetch(
      `${EMAIL_SHIELD_URL}/email-shield?input=${encodeURIComponent(email)}`
    );

    if (!response.ok) {
      console.error(`Email Shield error: ${response.status}`);
      return true; // Fail-open on errors
    }

    const data: EmailShieldResponse = await response.json();
    return data.is_valid;
  } catch (error) {
    console.error('Email Shield unreachable:', error);
    return true; // Fail-open on network errors
  }
}

// Usage
const isValid = await validateEmail('user@tempmail.com');
if (!isValid) {
  throw new Error('Please use a non-disposable email address');
}
```

### Python

```python
# email_shield.py
import os
import requests
from typing import Optional

EMAIL_SHIELD_URL = os.getenv('EMAIL_SHIELD_URL', 'http://localhost:3000')

def validate_email(email: str, api_key: Optional[str] = None) -> bool:
    """
    Validate an email address against the Email Shield service.
    Returns True if email is valid (not disposable).
    """
    try:
        headers = {}
        if api_key:
            headers['X-API-Key'] = api_key

        response = requests.get(
            f'{EMAIL_SHIELD_URL}/email-shield',
            params={'input': email},
            headers=headers,
            timeout=5
        )

        if response.status_code != 200:
            print(f'Email Shield error: {response.status_code}')
            return True  # Fail-open

        data = response.json()
        return data.get('is_valid', True)

    except requests.RequestException as e:
        print(f'Email Shield unreachable: {e}')
        return True  # Fail-open on network errors

# Usage
if not validate_email('user@mailinator.com'):
    raise ValueError('Disposable email addresses are not allowed')
```

### Go

```go
// emailshield/client.go
package emailshield

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"time"
)

var emailShieldURL = getEnv("EMAIL_SHIELD_URL", "http://localhost:3000")

type Response struct {
	IsValid bool   `json:"is_valid"`
	Error   string `json:"error,omitempty"`
}

func getEnv(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func ValidateEmail(email string) (bool, error) {
	client := &http.Client{Timeout: 5 * time.Second}

	reqURL := fmt.Sprintf("%s/email-shield?input=%s",
		emailShieldURL,
		url.QueryEscape(email))

	resp, err := client.Get(reqURL)
	if err != nil {
		return true, err // Fail-open
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return true, fmt.Errorf("email shield error: %d", resp.StatusCode)
	}

	var result Response
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return true, err
	}

	return result.IsValid, nil
}
```

### PHP

```php
<?php
// EmailShield.php

class EmailShield
{
    private string $baseUrl;
    private ?string $apiKey;

    public function __construct(
        ?string $baseUrl = null,
        ?string $apiKey = null
    ) {
        $this->baseUrl = $baseUrl ?? getenv('EMAIL_SHIELD_URL') ?: 'http://localhost:3000';
        $this->apiKey = $apiKey;
    }

    public function validate(string $email): bool
    {
        $url = $this->baseUrl . '/email-shield?' . http_build_query(['input' => $email]);

        $headers = [];
        if ($this->apiKey) {
            $headers[] = 'X-API-Key: ' . $this->apiKey;
        }

        $context = stream_context_create([
            'http' => [
                'method' => 'GET',
                'header' => implode("\r\n", $headers),
                'timeout' => 5,
            ]
        ]);

        $response = @file_get_contents($url, false, $context);

        if ($response === false) {
            return true; // Fail-open on errors
        }

        $data = json_decode($response, true);
        return $data['is_valid'] ?? true;
    }
}

// Usage
$shield = new EmailShield();
if (!$shield->validate('user@tempmail.com')) {
    throw new Exception('Disposable email addresses are not allowed');
}
```

### Ruby

```ruby
# email_shield.rb
require 'net/http'
require 'json'
require 'uri'

class EmailShield
  def initialize(base_url: nil, api_key: nil)
    @base_url = base_url || ENV['EMAIL_SHIELD_URL'] || 'http://localhost:3000'
    @api_key = api_key
  end

  def validate(email)
    uri = URI("#{@base_url}/email-shield")
    uri.query = URI.encode_www_form(input: email)

    request = Net::HTTP::Get.new(uri)
    request['X-API-Key'] = @api_key if @api_key

    response = Net::HTTP.start(uri.hostname, uri.port, open_timeout: 5, read_timeout: 5) do |http|
      http.request(request)
    end

    return true unless response.is_a?(Net::HTTPSuccess)

    data = JSON.parse(response.body)
    data['is_valid']
  rescue StandardError => e
    warn "Email Shield error: #{e.message}"
    true # Fail-open
  end
end

# Usage
shield = EmailShield.new
unless shield.validate('user@mailinator.com')
  raise 'Disposable email addresses are not allowed'
end
```

### cURL

```bash
# Basic validation
curl "http://localhost:3000/email-shield?input=user@example.com"

# With API key
curl -H "X-API-Key: your-api-key" \
  "http://localhost:3000/email-shield?input=user@example.com"

# Using in shell script
validate_email() {
  local email=$1
  local response=$(curl -s "http://localhost:3000/email-shield?input=$email")
  local is_valid=$(echo $response | jq -r '.is_valid')

  if [ "$is_valid" = "false" ]; then
    echo "Invalid: disposable email detected"
    return 1
  fi
  echo "Valid"
  return 0
}

validate_email "test@tempmail.com"
```

---

## Framework Integrations

### Express.js Middleware

```typescript
import { Request, Response, NextFunction } from 'express';

const EMAIL_SHIELD_URL = process.env.EMAIL_SHIELD_URL || 'http://localhost:3000';

export async function validateEmailMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const email = req.body.email;

  if (!email) {
    return next();
  }

  try {
    const response = await fetch(
      `${EMAIL_SHIELD_URL}/email-shield?input=${encodeURIComponent(email)}`
    );
    const { is_valid } = await response.json();

    if (!is_valid) {
      return res.status(400).json({
        error: 'Disposable email addresses are not allowed'
      });
    }

    next();
  } catch (error) {
    // Fail-open on errors
    next();
  }
}

// Usage
app.post('/register', validateEmailMiddleware, registerHandler);
```

### NestJS Guard

```typescript
import { Injectable, CanActivate, ExecutionContext, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class EmailShieldGuard implements CanActivate {
  constructor(private config: ConfigService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const email = request.body.email;

    if (!email) return true;

    const baseUrl = this.config.get('EMAIL_SHIELD_URL', 'http://localhost:3000');

    try {
      const response = await fetch(
        `${baseUrl}/email-shield?input=${encodeURIComponent(email)}`
      );
      const { is_valid } = await response.json();

      if (!is_valid) {
        throw new BadRequestException('Disposable email addresses are not allowed');
      }

      return true;
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      return true; // Fail-open
    }
  }
}
```

### Django Validator

```python
# validators.py
import os
import requests
from django.core.exceptions import ValidationError

EMAIL_SHIELD_URL = os.getenv('EMAIL_SHIELD_URL', 'http://localhost:3000')

def validate_not_disposable(email):
    """Django validator for disposable email detection."""
    try:
        response = requests.get(
            f'{EMAIL_SHIELD_URL}/email-shield',
            params={'input': email},
            timeout=5
        )

        if response.status_code == 200:
            data = response.json()
            if not data.get('is_valid', True):
                raise ValidationError(
                    'Disposable email addresses are not allowed.',
                    code='disposable_email'
                )
    except requests.RequestException:
        pass  # Fail-open

# Usage in model
class User(models.Model):
    email = models.EmailField(validators=[validate_not_disposable])
```

---

## Error Handling Best Practices

1. **Fail-Open**: On service errors, allow the email to proceed
2. **Timeouts**: Set reasonable timeouts (5 seconds max)
3. **Logging**: Log validation failures for monitoring
4. **Graceful Degradation**: Don't block registration if service is down

```typescript
async function safeValidateEmail(email: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(
      `${EMAIL_SHIELD_URL}/email-shield?input=${encodeURIComponent(email)}`,
      { signal: controller.signal }
    );

    clearTimeout(timeout);

    if (!response.ok) {
      console.warn(`Email Shield returned ${response.status}`);
      return true; // Fail-open
    }

    const { is_valid } = await response.json();
    return is_valid;
  } catch (error) {
    console.error('Email Shield validation failed:', error);
    return true; // Fail-open
  }
}
```

---

## Caching Recommendations

For high-traffic applications, consider caching responses:

```typescript
const cache = new Map<string, { isValid: boolean; expires: number }>();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

async function validateEmailCached(email: string): Promise<boolean> {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain) return false;

  const cached = cache.get(domain);
  if (cached && cached.expires > Date.now()) {
    return cached.isValid;
  }

  const isValid = await validateEmail(email);
  cache.set(domain, { isValid, expires: Date.now() + CACHE_TTL });

  return isValid;
}
```

---

## Monitoring

Track these metrics in your application:
- Validation request count
- Valid vs invalid ratio
- Response times
- Error rates
