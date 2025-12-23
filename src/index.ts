/**
 * Email Shield Service
 * A standalone, self-hosted disposable email domain detection service
 */

import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger as honoLogger } from 'hono/logger';
import { config } from './config.js';
import { logger } from './utils/logger.js';
import { domainService } from './domains/domain-service.js';
import { emailShieldHandler, healthHandler, readyHandler } from './handler/email-shield.js';
import { apiKeyMiddleware } from './middleware/api-key.js';
import { rateLimitMiddleware, stopRateLimitCleanup } from './middleware/rate-limit.js';

// Set logger level
logger.setLevel(config.logLevel);

// Create Hono app
const app = new Hono();

// Global middleware
app.use('*', cors());

// Add request logging in non-production
if (config.nodeEnv !== 'production') {
  app.use('*', honoLogger());
}

// Health and readiness endpoints (no auth required)
app.get('/health', healthHandler);
app.get('/ready', readyHandler);
app.get('/healthz', healthHandler);  // Kubernetes-style alias
app.get('/readyz', readyHandler);    // Kubernetes-style alias

// Root endpoint
app.get('/', (c) => {
  return c.json({
    service: 'email-shield',
    version: '1.0.0',
    description: 'Disposable email domain detection service',
    endpoints: {
      validate: 'GET /email-shield?input=<domain-or-email>',
      health: 'GET /health',
      ready: 'GET /ready',
    },
  });
});

// Apply rate limiting and API key auth to protected endpoints
app.use('/email-shield', rateLimitMiddleware);
app.use('/email-shield', apiKeyMiddleware);

// Main email shield endpoint
app.get('/email-shield', emailShieldHandler);

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not found' }, 404);
});

// Error handler
app.onError((err, c) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });

  const isValid = config.failSafeMode === 'allow';
  return c.json(
    { is_valid: isValid, error: 'Internal server error' },
    500
  );
});

// Graceful shutdown handling
function shutdown(signal: string): void {
  logger.info(`Received ${signal}, shutting down gracefully...`);
  stopRateLimitCleanup();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Initialize and start server
async function main(): Promise<void> {
  try {
    // Initialize domain service
    logger.info('Initializing domain service...');
    await domainService.initialize();

    // Start HTTP server
    const server = serve({
      fetch: app.fetch,
      port: config.port,
      hostname: config.host,
    });

    logger.info(`Email Shield Service started`, {
      host: config.host,
      port: config.port,
      failSafeMode: config.failSafeMode,
      apiKeyEnabled: !!config.apiKey,
      rateLimitEnabled: config.rateLimitEnabled,
      domainCount: domainService.getDomainCount(),
    });

    // Handle server errors
    server.on('error', (error: Error) => {
      logger.error('Server error', { error: error.message });
      process.exit(1);
    });
  } catch (error) {
    logger.error('Failed to start server', {
      error: error instanceof Error ? error.message : String(error),
    });
    process.exit(1);
  }
}

main();

export { app };
