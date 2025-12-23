/**
 * Domain normalization utilities
 * Handles IDN (Internationalized Domain Names) and common normalization tasks
 */

import { toASCII } from 'punycode';

/**
 * Normalize a domain for lookup
 * - Converts to lowercase
 * - Handles IDN/punycode conversion
 * - Trims whitespace
 * - Removes trailing dots
 */
export function normalizeDomain(domain: string): string {
  if (!domain || typeof domain !== 'string') {
    return '';
  }

  let normalized = domain.trim().toLowerCase();

  // Remove trailing dot (FQDN format)
  if (normalized.endsWith('.')) {
    normalized = normalized.slice(0, -1);
  }

  // Handle IDN domains (convert to ASCII/punycode)
  try {
    // Check if domain contains non-ASCII characters
    if (/[^\x00-\x7F]/.test(normalized)) {
      normalized = toASCII(normalized);
    }
  } catch {
    // If punycode conversion fails, continue with the original
  }

  return normalized;
}

/**
 * Extract domain from an email address
 * Returns the domain part after the @ symbol
 */
export function extractDomainFromEmail(email: string): string | null {
  if (!email || typeof email !== 'string') {
    return null;
  }

  const trimmed = email.trim();
  const atIndex = trimmed.lastIndexOf('@');

  if (atIndex === -1 || atIndex === trimmed.length - 1) {
    return null;
  }

  return trimmed.slice(atIndex + 1);
}

/**
 * Validate that a string looks like a valid domain
 */
export function isValidDomainFormat(domain: string): boolean {
  if (!domain || typeof domain !== 'string') {
    return false;
  }

  // Basic domain format validation
  // Must have at least one dot, no spaces, reasonable length
  const normalized = normalizeDomain(domain);

  if (normalized.length === 0 || normalized.length > 253) {
    return false;
  }

  // Must contain at least one dot
  if (!normalized.includes('.')) {
    return false;
  }

  // Check for invalid characters
  if (/[^a-z0-9.-]/.test(normalized)) {
    return false;
  }

  // No consecutive dots
  if (normalized.includes('..')) {
    return false;
  }

  // Cannot start or end with dot or hyphen
  if (/^[.-]|[.-]$/.test(normalized)) {
    return false;
  }

  // Each label must be valid
  const labels = normalized.split('.');
  for (const label of labels) {
    if (label.length === 0 || label.length > 63) {
      return false;
    }
    if (label.startsWith('-') || label.endsWith('-')) {
      return false;
    }
  }

  return true;
}
