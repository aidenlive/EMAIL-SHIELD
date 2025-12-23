/**
 * Domain Service Tests
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { domainService } from './domain-service.js';

describe('DomainService', () => {
  beforeAll(async () => {
    await domainService.initialize();
  });

  describe('initialization', () => {
    it('should be initialized', () => {
      expect(domainService.isInitialized()).toBe(true);
    });

    it('should have loaded domains', () => {
      expect(domainService.getDomainCount()).toBeGreaterThan(0);
    });
  });

  describe('checkDomain', () => {
    it('should detect mailinator.com as disposable', () => {
      const result = domainService.checkDomain('mailinator.com');
      expect(result.isValid).toBe(false);
      expect(result.domain).toBe('mailinator.com');
    });

    it('should detect tempmail.com as disposable', () => {
      const result = domainService.checkDomain('tempmail.com');
      expect(result.isValid).toBe(false);
    });

    it('should detect guerrillamail.com as disposable', () => {
      const result = domainService.checkDomain('guerrillamail.com');
      expect(result.isValid).toBe(false);
    });

    it('should allow gmail.com as valid', () => {
      const result = domainService.checkDomain('gmail.com');
      expect(result.isValid).toBe(true);
    });

    it('should allow outlook.com as valid', () => {
      const result = domainService.checkDomain('outlook.com');
      expect(result.isValid).toBe(true);
    });

    it('should allow yahoo.com as valid', () => {
      const result = domainService.checkDomain('yahoo.com');
      expect(result.isValid).toBe(true);
    });

    it('should extract domain from email address', () => {
      const result = domainService.checkDomain('user@mailinator.com');
      expect(result.isValid).toBe(false);
      expect(result.domain).toBe('mailinator.com');
    });

    it('should handle uppercase input', () => {
      const result = domainService.checkDomain('MAILINATOR.COM');
      expect(result.isValid).toBe(false);
      expect(result.domain).toBe('mailinator.com');
    });

    it('should handle whitespace', () => {
      const result = domainService.checkDomain('  mailinator.com  ');
      expect(result.isValid).toBe(false);
    });

    it('should reject empty input', () => {
      const result = domainService.checkDomain('');
      expect(result.isValid).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should reject invalid domain format', () => {
      const result = domainService.checkDomain('notadomain');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Invalid');
    });
  });

  describe('isDisposable', () => {
    it('should return true for disposable domains', () => {
      expect(domainService.isDisposable('mailinator.com')).toBe(true);
      expect(domainService.isDisposable('10minutemail.com')).toBe(true);
    });

    it('should return false for non-disposable domains', () => {
      expect(domainService.isDisposable('gmail.com')).toBe(false);
      expect(domainService.isDisposable('example.com')).toBe(false);
    });
  });

  describe('addDisposableDomain', () => {
    it('should add a new disposable domain', () => {
      const testDomain = 'test-disposable-domain.xyz';
      expect(domainService.isDisposable(testDomain)).toBe(false);

      domainService.addDisposableDomain(testDomain);
      expect(domainService.isDisposable(testDomain)).toBe(true);

      // Cleanup
      domainService.removeDisposableDomain(testDomain);
    });
  });

  describe('removeDisposableDomain', () => {
    it('should remove a disposable domain', () => {
      const testDomain = 'test-remove-domain.xyz';
      domainService.addDisposableDomain(testDomain);
      expect(domainService.isDisposable(testDomain)).toBe(true);

      const removed = domainService.removeDisposableDomain(testDomain);
      expect(removed).toBe(true);
      expect(domainService.isDisposable(testDomain)).toBe(false);
    });

    it('should return false when removing non-existent domain', () => {
      const removed = domainService.removeDisposableDomain('never-existed.xyz');
      expect(removed).toBe(false);
    });
  });
});
