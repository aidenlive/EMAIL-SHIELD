/**
 * API Key Authentication Middleware
 * Optional authentication layer for the Email Shield Service
 */

import { Context, Next } from 'hono';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

/**
 * API Key authentication middleware
 * Checks for valid API key in Authorization header or X-API-Key header
 */
export async function apiKeyMiddleware(c: Context, next: Next): Promise<Response | void> {
  // Skip if API key is not configured
  if (!config.apiKey) {
    return next();
  }

  // Extract API key from headers
  const authHeader = c.req.header('Authorization');
  const xApiKey = c.req.header('X-API-Key');

  let providedKey: string | undefined;

  // Check Authorization header (Bearer token format)
  if (authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match) {
      providedKey = match[1];
    }
  }

  // Fallback to X-API-Key header
  if (!providedKey && xApiKey) {
    providedKey = xApiKey;
  }

  // Validate API key
  if (!providedKey) {
    logger.debug('Request missing API key');
    return c.json(
      { is_valid: false, error: 'Authentication required' },
      401
    );
  }

  // Constant-time comparison to prevent timing attacks
  if (!secureCompare(providedKey, config.apiKey)) {
    logger.warn('Invalid API key provided');
    return c.json(
      { is_valid: false, error: 'Invalid API key' },
      403
    );
  }

  return next();
}

/**
 * Constant-time string comparison to prevent timing attacks
 */
function secureCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}
