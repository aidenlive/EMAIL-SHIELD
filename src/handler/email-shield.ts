/**
 * Email Shield Handler
 * Handles the /email-shield endpoint for domain validation
 */

import { Context } from 'hono';
import { domainService } from '../domains/domain-service.js';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

export interface EmailShieldResponse {
  is_valid: boolean;
  domain?: string;
  error?: string;
}

/**
 * Handle GET /email-shield requests
 */
export async function emailShieldHandler(c: Context): Promise<Response> {
  const startTime = Date.now();

  try {
    // Get input from query params
    const input = c.req.query('input');

    if (!input) {
      logger.debug('Request missing input parameter');
      return c.json<EmailShieldResponse>(
        { is_valid: false, error: 'Missing required parameter: input' },
        400
      );
    }

    // Check if service is initialized
    if (!domainService.isInitialized()) {
      logger.error('Domain service not initialized');
      return handleServiceError(c, 'Service not initialized');
    }

    // Perform domain check
    const result = domainService.checkDomain(input);

    const duration = Date.now() - startTime;
    logger.debug('Domain check completed', {
      domain: result.domain,
      isValid: result.isValid,
      durationMs: duration,
    });

    // Return result
    if (result.error) {
      return c.json<EmailShieldResponse>(
        { is_valid: false, error: result.error },
        400
      );
    }

    return c.json<EmailShieldResponse>({ is_valid: result.isValid });
  } catch (error) {
    logger.error('Error processing email shield request', {
      error: error instanceof Error ? error.message : String(error),
    });
    return handleServiceError(c, 'Internal server error');
  }
}

/**
 * Handle service errors based on fail-safe configuration
 */
function handleServiceError(c: Context, message: string): Response {
  const isValid = config.failSafeMode === 'allow';

  logger.warn(`Service error, fail-safe mode: ${config.failSafeMode}`, {
    isValid,
    message,
  });

  return c.json<EmailShieldResponse>(
    { is_valid: isValid, error: message },
    500
  );
}

/**
 * Health check handler
 */
export async function healthHandler(c: Context): Promise<Response> {
  const isHealthy = domainService.isInitialized();
  const domainCount = domainService.getDomainCount();

  return c.json(
    {
      status: isHealthy ? 'healthy' : 'unhealthy',
      initialized: isHealthy,
      domainCount,
      failSafeMode: config.failSafeMode,
      timestamp: new Date().toISOString(),
    },
    isHealthy ? 200 : 503
  );
}

/**
 * Ready check handler (for Kubernetes probes)
 */
export async function readyHandler(c: Context): Promise<Response> {
  if (domainService.isInitialized()) {
    return c.text('OK', 200);
  }
  return c.text('Not Ready', 503);
}
