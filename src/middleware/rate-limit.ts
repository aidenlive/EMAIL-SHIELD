/**
 * Rate Limiting Middleware
 * Simple in-memory rate limiter for the Email Shield Service
 */

import { Context, Next } from 'hono';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

// In-memory store for rate limiting
const rateLimitStore = new Map<string, RateLimitEntry>();

// Cleanup interval (every 5 minutes)
const CLEANUP_INTERVAL = 5 * 60 * 1000;

// Start cleanup interval
let cleanupTimer: ReturnType<typeof setInterval> | null = null;

function startCleanup(): void {
  if (cleanupTimer) return;

  cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of rateLimitStore.entries()) {
      if (entry.resetTime < now) {
        rateLimitStore.delete(key);
      }
    }
  }, CLEANUP_INTERVAL);

  // Don't keep the process alive just for cleanup
  if (cleanupTimer.unref) {
    cleanupTimer.unref();
  }
}

/**
 * Get client identifier for rate limiting
 * Uses X-Forwarded-For header or falls back to connection info
 */
function getClientId(c: Context): string {
  // Check for forwarded headers (when behind proxy/load balancer)
  const forwarded = c.req.header('X-Forwarded-For');
  if (forwarded) {
    // Take the first IP in the chain
    return forwarded.split(',')[0].trim();
  }

  const realIp = c.req.header('X-Real-IP');
  if (realIp) {
    return realIp.trim();
  }

  // Fallback to a default identifier
  return 'unknown';
}

/**
 * Rate limiting middleware
 */
export async function rateLimitMiddleware(c: Context, next: Next): Promise<Response | void> {
  // Skip if rate limiting is disabled
  if (!config.rateLimitEnabled) {
    return next();
  }

  // Start cleanup if not already running
  startCleanup();

  const clientId = getClientId(c);
  const now = Date.now();
  const windowMs = config.rateLimitWindowMs;
  const maxRequests = config.rateLimitMaxRequests;

  let entry = rateLimitStore.get(clientId);

  // Create new entry if doesn't exist or window expired
  if (!entry || entry.resetTime < now) {
    entry = {
      count: 0,
      resetTime: now + windowMs,
    };
    rateLimitStore.set(clientId, entry);
  }

  // Increment request count
  entry.count++;

  // Calculate remaining requests and reset time
  const remaining = Math.max(0, maxRequests - entry.count);
  const resetSeconds = Math.ceil((entry.resetTime - now) / 1000);

  // Set rate limit headers
  c.header('X-RateLimit-Limit', String(maxRequests));
  c.header('X-RateLimit-Remaining', String(remaining));
  c.header('X-RateLimit-Reset', String(resetSeconds));

  // Check if rate limit exceeded
  if (entry.count > maxRequests) {
    logger.warn('Rate limit exceeded', { clientId, count: entry.count });

    c.header('Retry-After', String(resetSeconds));

    return c.json(
      {
        is_valid: false,
        error: 'Rate limit exceeded. Please try again later.'
      },
      429
    );
  }

  return next();
}

/**
 * Stop the cleanup interval (for graceful shutdown)
 */
export function stopRateLimitCleanup(): void {
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
}
