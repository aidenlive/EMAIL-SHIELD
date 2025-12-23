#!/bin/bash

# Email Shield Service - cURL Examples
# =====================================
# These examples demonstrate how to interact with the Email Shield API

BASE_URL="${EMAIL_SHIELD_URL:-http://localhost:3000}"

echo "Email Shield Service - cURL Examples"
echo "====================================="
echo "Base URL: $BASE_URL"
echo ""

# ----------------------
# Basic Usage
# ----------------------

echo "1. Check a valid domain (gmail.com):"
curl -s "$BASE_URL/email-shield?input=gmail.com" | jq .
echo ""

echo "2. Check a disposable domain (mailinator.com):"
curl -s "$BASE_URL/email-shield?input=mailinator.com" | jq .
echo ""

echo "3. Check a full email address:"
curl -s "$BASE_URL/email-shield?input=user@tempmail.com" | jq .
echo ""

# ----------------------
# Health Checks
# ----------------------

echo "4. Health check:"
curl -s "$BASE_URL/health" | jq .
echo ""

echo "5. Ready check:"
curl -s -w "Status: %{http_code}\n" "$BASE_URL/ready"
echo ""

# ----------------------
# Service Info
# ----------------------

echo "6. Service info:"
curl -s "$BASE_URL/" | jq .
echo ""

# ----------------------
# With Headers
# ----------------------

echo "7. With API key (if configured):"
curl -s -H "X-API-Key: your-api-key" "$BASE_URL/email-shield?input=example.com" | jq .
echo ""

echo "8. With Bearer token:"
curl -s -H "Authorization: Bearer your-api-key" "$BASE_URL/email-shield?input=example.com" | jq .
echo ""

# ----------------------
# Error Cases
# ----------------------

echo "9. Missing input parameter:"
curl -s "$BASE_URL/email-shield" | jq .
echo ""

echo "10. Invalid domain format:"
curl -s "$BASE_URL/email-shield?input=notadomain" | jq .
echo ""

# ----------------------
# Batch Validation Example
# ----------------------

echo "11. Batch validation (sequential):"
DOMAINS=("gmail.com" "yahoo.com" "mailinator.com" "tempmail.com" "outlook.com")
for domain in "${DOMAINS[@]}"; do
  result=$(curl -s "$BASE_URL/email-shield?input=$domain")
  is_valid=$(echo "$result" | jq -r '.is_valid')
  echo "  $domain: $is_valid"
done
echo ""

# ----------------------
# Timing Example
# ----------------------

echo "12. Response timing:"
curl -s -w "Response time: %{time_total}s\n" -o /dev/null "$BASE_URL/email-shield?input=test@example.com"
echo ""

echo "Done!"
