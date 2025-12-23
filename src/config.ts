/**
 * Email Shield Service Configuration
 * Environment-based configuration with sensible defaults
 */

export interface Config {
  /** Server port */
  port: number;
  /** Server host */
  host: string;
  /** Fail-safe behavior: 'allow' passes emails on error, 'deny' blocks them */
  failSafeMode: 'allow' | 'deny';
  /** Optional API key for authentication */
  apiKey: string | undefined;
  /** Rate limiting enabled */
  rateLimitEnabled: boolean;
  /** Max requests per window */
  rateLimitMaxRequests: number;
  /** Rate limit window in milliseconds */
  rateLimitWindowMs: number;
  /** Log level */
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  /** Node environment */
  nodeEnv: string;
}

function getEnvString(key: string, defaultValue: string): string {
  return process.env[key] ?? defaultValue;
}

function getEnvInt(key: string, defaultValue: number): number {
  const value = process.env[key];
  if (value === undefined) return defaultValue;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

function getEnvBoolean(key: string, defaultValue: boolean): boolean {
  const value = process.env[key];
  if (value === undefined) return defaultValue;
  return value.toLowerCase() === 'true' || value === '1';
}

export function loadConfig(): Config {
  const failSafeMode = getEnvString('FAIL_SAFE_MODE', 'allow');
  if (failSafeMode !== 'allow' && failSafeMode !== 'deny') {
    throw new Error(`Invalid FAIL_SAFE_MODE: ${failSafeMode}. Must be 'allow' or 'deny'.`);
  }

  const logLevel = getEnvString('LOG_LEVEL', 'info');
  if (!['debug', 'info', 'warn', 'error'].includes(logLevel)) {
    throw new Error(`Invalid LOG_LEVEL: ${logLevel}. Must be 'debug', 'info', 'warn', or 'error'.`);
  }

  return {
    port: getEnvInt('PORT', 3000),
    host: getEnvString('HOST', '0.0.0.0'),
    failSafeMode: failSafeMode as 'allow' | 'deny',
    apiKey: process.env.API_KEY,
    rateLimitEnabled: getEnvBoolean('RATE_LIMIT_ENABLED', false),
    rateLimitMaxRequests: getEnvInt('RATE_LIMIT_MAX_REQUESTS', 100),
    rateLimitWindowMs: getEnvInt('RATE_LIMIT_WINDOW_MS', 60000),
    logLevel: logLevel as Config['logLevel'],
    nodeEnv: getEnvString('NODE_ENV', 'production'),
  };
}

export const config = loadConfig();
