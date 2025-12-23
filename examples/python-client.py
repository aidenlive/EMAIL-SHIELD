#!/usr/bin/env python3
"""
Email Shield Service - Python Client Example
=============================================
A complete client implementation with caching and retry logic.
"""

import os
import time
from typing import Optional, Dict, Any
from dataclasses import dataclass, field
from functools import lru_cache
import requests


@dataclass
class EmailShieldConfig:
    """Configuration for Email Shield client."""
    base_url: str = "http://localhost:3000"
    api_key: Optional[str] = None
    timeout: float = 5.0
    retries: int = 2
    retry_delay: float = 0.1


@dataclass
class ValidationResult:
    """Result of email validation."""
    email: str
    domain: str
    is_valid: bool
    cached: bool = False
    duration_ms: float = 0.0
    error: Optional[str] = None


class EmailShieldClient:
    """Client for the Email Shield Service."""

    def __init__(self, config: Optional[EmailShieldConfig] = None):
        self.config = config or EmailShieldConfig(
            base_url=os.getenv("EMAIL_SHIELD_URL", "http://localhost:3000"),
            api_key=os.getenv("EMAIL_SHIELD_API_KEY"),
        )
        self._session = requests.Session()
        self._cache: Dict[str, bool] = {}
        self._cache_expiry: Dict[str, float] = {}
        self._cache_ttl = 3600  # 1 hour

    def _extract_domain(self, email: str) -> str:
        """Extract domain from email address."""
        email = email.strip().lower()
        if "@" in email:
            return email.split("@")[-1]
        return email

    def _get_from_cache(self, domain: str) -> Optional[bool]:
        """Get cached result if available and not expired."""
        if domain not in self._cache:
            return None

        expiry = self._cache_expiry.get(domain, 0)
        if time.time() > expiry:
            del self._cache[domain]
            del self._cache_expiry[domain]
            return None

        return self._cache[domain]

    def _set_cache(self, domain: str, is_valid: bool) -> None:
        """Cache validation result."""
        self._cache[domain] = is_valid
        self._cache_expiry[domain] = time.time() + self._cache_ttl

    def _make_request(self, domain: str) -> bool:
        """Make HTTP request to Email Shield service."""
        url = f"{self.config.base_url}/email-shield"
        headers = {}
        if self.config.api_key:
            headers["X-API-Key"] = self.config.api_key

        for attempt in range(self.config.retries + 1):
            try:
                response = self._session.get(
                    url,
                    params={"input": domain},
                    headers=headers,
                    timeout=self.config.timeout,
                )

                if response.status_code == 200:
                    data = response.json()
                    return data.get("is_valid", True)

                print(f"Email Shield returned {response.status_code}")
                return True  # Fail-open

            except requests.RequestException as e:
                if attempt < self.config.retries:
                    delay = self.config.retry_delay * (2 ** attempt)
                    time.sleep(delay)
                else:
                    print(f"Email Shield request failed: {e}")
                    return True  # Fail-open

        return True

    def validate(self, email: str) -> ValidationResult:
        """
        Validate an email address.

        Args:
            email: Email address or domain to validate

        Returns:
            ValidationResult with validation details
        """
        start_time = time.time()
        domain = self._extract_domain(email)

        if not domain or "." not in domain:
            return ValidationResult(
                email=email,
                domain=domain,
                is_valid=False,
                error="Invalid domain format",
                duration_ms=(time.time() - start_time) * 1000,
            )

        # Check cache
        cached_result = self._get_from_cache(domain)
        if cached_result is not None:
            return ValidationResult(
                email=email,
                domain=domain,
                is_valid=cached_result,
                cached=True,
                duration_ms=(time.time() - start_time) * 1000,
            )

        # Make request
        is_valid = self._make_request(domain)
        self._set_cache(domain, is_valid)

        return ValidationResult(
            email=email,
            domain=domain,
            is_valid=is_valid,
            cached=False,
            duration_ms=(time.time() - start_time) * 1000,
        )

    def validate_batch(self, emails: list[str]) -> list[ValidationResult]:
        """Validate multiple email addresses."""
        return [self.validate(email) for email in emails]

    def is_healthy(self) -> bool:
        """Check if Email Shield service is healthy."""
        try:
            response = self._session.get(
                f"{self.config.base_url}/health",
                timeout=self.config.timeout,
            )
            if response.status_code == 200:
                data = response.json()
                return data.get("status") == "healthy"
            return False
        except requests.RequestException:
            return False

    def clear_cache(self) -> None:
        """Clear the validation cache."""
        self._cache.clear()
        self._cache_expiry.clear()


# ----------------------
# Django Integration
# ----------------------

def django_validator_factory(client: Optional[EmailShieldClient] = None):
    """Create a Django validator using Email Shield."""
    from django.core.exceptions import ValidationError

    _client = client or EmailShieldClient()

    def validate_not_disposable(email: str) -> None:
        result = _client.validate(email)
        if not result.is_valid:
            raise ValidationError(
                "Disposable email addresses are not allowed.",
                code="disposable_email",
            )

    return validate_not_disposable


# ----------------------
# Flask Integration
# ----------------------

def flask_decorator_factory(client: Optional[EmailShieldClient] = None):
    """Create a Flask decorator for email validation."""
    from functools import wraps
    from flask import request, jsonify

    _client = client or EmailShieldClient()

    def validate_email(email_field: str = "email"):
        def decorator(f):
            @wraps(f)
            def decorated_function(*args, **kwargs):
                email = request.json.get(email_field) if request.json else None
                if email:
                    result = _client.validate(email)
                    if not result.is_valid:
                        return jsonify({"error": "Disposable email not allowed"}), 400
                return f(*args, **kwargs)
            return decorated_function
        return decorator
    return validate_email


# ----------------------
# Example Usage
# ----------------------

def main():
    print("Email Shield Python Client Example")
    print("===================================\n")

    # Create client
    client = EmailShieldClient()

    # Check health
    healthy = client.is_healthy()
    print(f"Service healthy: {healthy}\n")

    # Test emails
    test_emails = [
        "user@gmail.com",
        "test@mailinator.com",
        "contact@tempmail.com",
        "hello@outlook.com",
        "support@guerrillamail.com",
    ]

    # Single validations
    print("Single validations:")
    for email in test_emails:
        result = client.validate(email)
        status = "✓ valid" if result.is_valid else "✗ disposable"
        print(f"  {email}: {status} ({result.duration_ms:.2f}ms)")
    print()

    # Cache demonstration
    print("Cache test:")
    result1 = client.validate("user@gmail.com")
    print(f"  First request: {result1.duration_ms:.2f}ms (cached: {result1.cached})")

    result2 = client.validate("user@gmail.com")
    print(f"  Second request: {result2.duration_ms:.2f}ms (cached: {result2.cached})")
    print()

    # Batch validation
    print("Batch validation:")
    results = client.validate_batch(test_emails)
    for result in results:
        status = "✓" if result.is_valid else "✗"
        print(f"  {result.email}: {status}")


if __name__ == "__main__":
    main()
