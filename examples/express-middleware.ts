/**
 * Email Shield Service - Express.js Middleware Example
 * =====================================================
 * Demonstrates integration with Express.js applications
 */

import express, { Request, Response, NextFunction } from 'express';

// ----------------------
// Configuration
// ----------------------

const EMAIL_SHIELD_URL = process.env.EMAIL_SHIELD_URL ?? 'http://localhost:3000';
const EMAIL_SHIELD_API_KEY = process.env.EMAIL_SHIELD_API_KEY;
const VALIDATION_TIMEOUT = 5000;

// ----------------------
// Email Shield Middleware
// ----------------------

interface ValidationOptions {
  /** Field name in request body containing email (default: 'email') */
  field?: string;
  /** Fail mode: 'open' allows on error, 'closed' blocks on error */
  failMode?: 'open' | 'closed';
  /** Custom error message */
  errorMessage?: string;
  /** Optional callback for logging/metrics */
  onValidation?: (email: string, isValid: boolean, duration: number) => void;
}

function emailShieldMiddleware(options: ValidationOptions = {}) {
  const {
    field = 'email',
    failMode = 'open',
    errorMessage = 'Disposable email addresses are not allowed',
    onValidation,
  } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    // Extract email from request body, query, or params
    const email =
      req.body?.[field] ??
      req.query?.[field] ??
      req.params?.[field];

    // Skip if no email provided
    if (!email || typeof email !== 'string') {
      return next();
    }

    const startTime = Date.now();

    try {
      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), VALIDATION_TIMEOUT);

      // Build request headers
      const headers: Record<string, string> = {};
      if (EMAIL_SHIELD_API_KEY) {
        headers['X-API-Key'] = EMAIL_SHIELD_API_KEY;
      }

      // Make validation request
      const response = await fetch(
        `${EMAIL_SHIELD_URL}/email-shield?input=${encodeURIComponent(email)}`,
        {
          signal: controller.signal,
          headers,
        }
      );

      clearTimeout(timeoutId);

      if (!response.ok) {
        console.warn(`Email Shield returned status ${response.status}`);
        if (failMode === 'closed') {
          return res.status(400).json({ error: errorMessage });
        }
        return next();
      }

      const data = await response.json();
      const duration = Date.now() - startTime;

      // Call validation callback
      if (onValidation) {
        onValidation(email, data.is_valid, duration);
      }

      // Block disposable emails
      if (!data.is_valid) {
        return res.status(400).json({ error: errorMessage });
      }

      next();
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error('Email Shield validation error:', error);

      // Call validation callback with error
      if (onValidation) {
        onValidation(email, failMode === 'open', duration);
      }

      if (failMode === 'closed') {
        return res.status(400).json({ error: errorMessage });
      }
      next();
    }
  };
}

// ----------------------
// Example Application
// ----------------------

const app = express();
app.use(express.json());

// Validation metrics (example)
const metrics = {
  total: 0,
  valid: 0,
  invalid: 0,
  errors: 0,
  totalDuration: 0,
};

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', metrics });
});

// Registration endpoint with email validation
app.post(
  '/register',
  emailShieldMiddleware({
    field: 'email',
    failMode: 'open',
    errorMessage: 'Please use a valid, non-disposable email address',
    onValidation: (email, isValid, duration) => {
      metrics.total++;
      metrics.totalDuration += duration;
      if (isValid) {
        metrics.valid++;
      } else {
        metrics.invalid++;
      }
      console.log(`Validated ${email}: ${isValid} (${duration}ms)`);
    },
  }),
  (req: Request, res: Response) => {
    // Registration logic here
    res.json({
      message: 'Registration successful',
      email: req.body.email,
    });
  }
);

// Newsletter signup with stricter validation
app.post(
  '/newsletter',
  emailShieldMiddleware({
    field: 'email',
    failMode: 'closed', // Block on any error
    errorMessage: 'A valid email address is required for newsletter signup',
  }),
  (req: Request, res: Response) => {
    res.json({
      message: 'Subscribed to newsletter',
      email: req.body.email,
    });
  }
);

// Contact form with validation on different field
app.post(
  '/contact',
  emailShieldMiddleware({ field: 'contact_email' }),
  (req: Request, res: Response) => {
    res.json({
      message: 'Message sent',
      email: req.body.contact_email,
    });
  }
);

// ----------------------
// Start Server
// ----------------------

const PORT = process.env.PORT ?? 4000;

app.listen(PORT, () => {
  console.log(`Example app listening on port ${PORT}`);
  console.log(`Email Shield URL: ${EMAIL_SHIELD_URL}`);
});

export { emailShieldMiddleware };
