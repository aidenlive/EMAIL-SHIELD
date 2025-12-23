/**
 * Domain Service
 * Provides O(1) lookup for disposable email domains using an in-memory Set
 */

import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { normalizeDomain, extractDomainFromEmail, isValidDomainFormat } from '../utils/domain-normalizer.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export interface DomainCheckResult {
  /** Whether the domain/email is valid (not disposable) */
  isValid: boolean;
  /** The normalized domain that was checked */
  domain: string;
  /** Whether an error occurred during check */
  error?: string;
}

class DomainService {
  private disposableDomains: Set<string> = new Set();
  private initialized: boolean = false;

  /**
   * Initialize the domain service by loading the domain list
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      await this.loadDomains();
      this.initialized = true;
      logger.info(`Domain service initialized with ${this.disposableDomains.size} disposable domains`);
    } catch (error) {
      logger.error('Failed to initialize domain service', {
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  /**
   * Load domains from compiled JSON or fallback to raw lists
   */
  private async loadDomains(): Promise<void> {
    // Try to load compiled domain list first
    const compiledPath = join(__dirname, 'compiled.json');

    if (existsSync(compiledPath)) {
      const data = readFileSync(compiledPath, 'utf-8');
      const domains: string[] = JSON.parse(data);
      this.disposableDomains = new Set(domains);
      logger.debug(`Loaded ${domains.length} domains from compiled.json`);
      return;
    }

    // Fallback to loading raw domain files
    await this.loadRawDomainFiles();
  }

  /**
   * Load domains from raw text files
   */
  private async loadRawDomainFiles(): Promise<void> {
    const listFiles = [
      'disposable-domains.txt',
      'custom-domains.txt',
    ];

    for (const file of listFiles) {
      const filePath = join(__dirname, file);
      if (existsSync(filePath)) {
        const content = readFileSync(filePath, 'utf-8');
        this.parseDomainFile(content);
        logger.debug(`Loaded domains from ${file}`);
      }
    }
  }

  /**
   * Parse a domain file and add domains to the set
   */
  private parseDomainFile(content: string): void {
    const lines = content.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      // Skip empty lines and comments
      if (trimmed && !trimmed.startsWith('#')) {
        const normalized = normalizeDomain(trimmed);
        if (normalized) {
          this.disposableDomains.add(normalized);
        }
      }
    }
  }

  /**
   * Check if a domain is disposable
   * O(1) lookup time
   */
  isDisposable(domain: string): boolean {
    const normalized = normalizeDomain(domain);
    return this.disposableDomains.has(normalized);
  }

  /**
   * Check a domain or email and return validation result
   */
  checkDomain(input: string): DomainCheckResult {
    if (!input || typeof input !== 'string') {
      return {
        isValid: false,
        domain: '',
        error: 'Invalid input: empty or not a string',
      };
    }

    // Determine if input is an email or domain
    let domain: string;
    if (input.includes('@')) {
      const extracted = extractDomainFromEmail(input);
      if (!extracted) {
        return {
          isValid: false,
          domain: '',
          error: 'Invalid email format',
        };
      }
      domain = extracted;
    } else {
      domain = input;
    }

    const normalized = normalizeDomain(domain);

    // Validate domain format
    if (!isValidDomainFormat(normalized)) {
      return {
        isValid: false,
        domain: normalized,
        error: 'Invalid domain format',
      };
    }

    // Check if domain is disposable
    const isDisposable = this.isDisposable(normalized);

    return {
      isValid: !isDisposable,
      domain: normalized,
    };
  }

  /**
   * Get the count of loaded disposable domains
   */
  getDomainCount(): number {
    return this.disposableDomains.size;
  }

  /**
   * Check if service is initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Add a domain to the disposable list (for runtime additions)
   */
  addDisposableDomain(domain: string): void {
    const normalized = normalizeDomain(domain);
    if (normalized) {
      this.disposableDomains.add(normalized);
    }
  }

  /**
   * Remove a domain from the disposable list
   */
  removeDisposableDomain(domain: string): boolean {
    const normalized = normalizeDomain(domain);
    return this.disposableDomains.delete(normalized);
  }
}

// Singleton instance
export const domainService = new DomainService();
