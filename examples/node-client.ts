/**
 * Email Shield Service - Node.js/TypeScript Client Example
 * =========================================================
 * A complete client implementation with retry logic and caching
 */

interface EmailShieldConfig {
  baseUrl: string;
  apiKey?: string;
  timeout?: number;
  retries?: number;
  cacheTtl?: number;
}

interface EmailShieldResponse {
  is_valid: boolean;
  error?: string;
}

interface CacheEntry {
  isValid: boolean;
  expires: number;
}

class EmailShieldClient {
  private baseUrl: string;
  private apiKey?: string;
  private timeout: number;
  private retries: number;
  private cacheTtl: number;
  private cache: Map<string, CacheEntry>;

  constructor(config: EmailShieldConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.apiKey = config.apiKey;
    this.timeout = config.timeout ?? 5000;
    this.retries = config.retries ?? 2;
    this.cacheTtl = config.cacheTtl ?? 3600000; // 1 hour
    this.cache = new Map();
  }

  /**
   * Extract domain from email or return input if already a domain
   */
  private extractDomain(input: string): string {
    const trimmed = input.trim().toLowerCase();
    if (trimmed.includes('@')) {
      return trimmed.split('@').pop() ?? '';
    }
    return trimmed;
  }

  /**
   * Check cache for domain
   */
  private getFromCache(domain: string): boolean | undefined {
    const entry = this.cache.get(domain);
    if (entry && entry.expires > Date.now()) {
      return entry.isValid;
    }
    if (entry) {
      this.cache.delete(domain);
    }
    return undefined;
  }

  /**
   * Store result in cache
   */
  private setCache(domain: string, isValid: boolean): void {
    this.cache.set(domain, {
      isValid,
      expires: Date.now() + this.cacheTtl,
    });
  }

  /**
   * Make HTTP request with timeout
   */
  private async fetchWithTimeout(url: string): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const headers: Record<string, string> = {};
      if (this.apiKey) {
        headers['X-API-Key'] = this.apiKey;
      }

      const response = await fetch(url, {
        signal: controller.signal,
        headers,
      });

      return response;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Validate email with retry logic
   */
  private async validateWithRetry(domain: string, attempt: number = 0): Promise<boolean> {
    try {
      const url = `${this.baseUrl}/email-shield?input=${encodeURIComponent(domain)}`;
      const response = await this.fetchWithTimeout(url);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data: EmailShieldResponse = await response.json();
      return data.is_valid;
    } catch (error) {
      if (attempt < this.retries) {
        // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 100));
        return this.validateWithRetry(domain, attempt + 1);
      }

      console.error(`Email Shield validation failed after ${attempt + 1} attempts:`, error);
      return true; // Fail-open
    }
  }

  /**
   * Validate an email address
   * @param input - Email address or domain to validate
   * @returns true if valid (not disposable), false if disposable
   */
  async validate(input: string): Promise<boolean> {
    const domain = this.extractDomain(input);

    if (!domain || !domain.includes('.')) {
      return false;
    }

    // Check cache first
    const cached = this.getFromCache(domain);
    if (cached !== undefined) {
      return cached;
    }

    // Make API request
    const isValid = await this.validateWithRetry(domain);

    // Cache result
    this.setCache(domain, isValid);

    return isValid;
  }

  /**
   * Validate multiple emails in parallel
   */
  async validateBatch(inputs: string[]): Promise<Map<string, boolean>> {
    const results = new Map<string, boolean>();

    await Promise.all(
      inputs.map(async (input) => {
        const isValid = await this.validate(input);
        results.set(input, isValid);
      })
    );

    return results;
  }

  /**
   * Check service health
   */
  async isHealthy(): Promise<boolean> {
    try {
      const response = await this.fetchWithTimeout(`${this.baseUrl}/health`);
      if (!response.ok) return false;

      const data = await response.json();
      return data.status === 'healthy';
    } catch {
      return false;
    }
  }

  /**
   * Clear the validation cache
   */
  clearCache(): void {
    this.cache.clear();
  }
}

// ----------------------
// Usage Example
// ----------------------

async function main() {
  // Create client
  const client = new EmailShieldClient({
    baseUrl: process.env.EMAIL_SHIELD_URL ?? 'http://localhost:3000',
    apiKey: process.env.EMAIL_SHIELD_API_KEY,
    timeout: 5000,
    retries: 2,
    cacheTtl: 3600000,
  });

  console.log('Email Shield Client Example');
  console.log('===========================\n');

  // Check health
  const healthy = await client.isHealthy();
  console.log(`Service healthy: ${healthy}\n`);

  // Single validation
  const testEmails = [
    'user@gmail.com',
    'test@mailinator.com',
    'contact@tempmail.com',
    'hello@outlook.com',
    'support@guerrillamail.com',
  ];

  console.log('Single validations:');
  for (const email of testEmails) {
    const isValid = await client.validate(email);
    console.log(`  ${email}: ${isValid ? '✓ valid' : '✗ disposable'}`);
  }
  console.log();

  // Batch validation
  console.log('Batch validation:');
  const batchResults = await client.validateBatch(testEmails);
  for (const [email, isValid] of batchResults) {
    console.log(`  ${email}: ${isValid ? '✓' : '✗'}`);
  }
  console.log();

  // Cache demonstration
  console.log('Cache test (second request should be instant):');
  const start1 = Date.now();
  await client.validate('user@gmail.com');
  console.log(`  First request: ${Date.now() - start1}ms`);

  const start2 = Date.now();
  await client.validate('user@gmail.com');
  console.log(`  Cached request: ${Date.now() - start2}ms`);
}

main().catch(console.error);

export { EmailShieldClient, EmailShieldConfig, EmailShieldResponse };
