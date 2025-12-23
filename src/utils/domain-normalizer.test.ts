/**
 * Domain Normalizer Tests
 */

import { describe, it, expect } from 'vitest';
import {
  normalizeDomain,
  extractDomainFromEmail,
  isValidDomainFormat,
} from './domain-normalizer.js';

describe('normalizeDomain', () => {
  it('should lowercase domain', () => {
    expect(normalizeDomain('GMAIL.COM')).toBe('gmail.com');
    expect(normalizeDomain('Gmail.Com')).toBe('gmail.com');
  });

  it('should trim whitespace', () => {
    expect(normalizeDomain('  gmail.com  ')).toBe('gmail.com');
    expect(normalizeDomain('\tgmail.com\n')).toBe('gmail.com');
  });

  it('should remove trailing dot', () => {
    expect(normalizeDomain('gmail.com.')).toBe('gmail.com');
  });

  it('should handle empty input', () => {
    expect(normalizeDomain('')).toBe('');
    expect(normalizeDomain(null as unknown as string)).toBe('');
    expect(normalizeDomain(undefined as unknown as string)).toBe('');
  });
});

describe('extractDomainFromEmail', () => {
  it('should extract domain from email', () => {
    expect(extractDomainFromEmail('user@gmail.com')).toBe('gmail.com');
    expect(extractDomainFromEmail('test.user@example.org')).toBe('example.org');
  });

  it('should handle multiple @ symbols', () => {
    expect(extractDomainFromEmail('user@host@gmail.com')).toBe('gmail.com');
  });

  it('should return null for invalid emails', () => {
    expect(extractDomainFromEmail('notanemail')).toBeNull();
    expect(extractDomainFromEmail('user@')).toBeNull();
    expect(extractDomainFromEmail('')).toBeNull();
  });

  it('should trim whitespace', () => {
    expect(extractDomainFromEmail('  user@gmail.com  ')).toBe('gmail.com');
  });
});

describe('isValidDomainFormat', () => {
  it('should accept valid domains', () => {
    expect(isValidDomainFormat('gmail.com')).toBe(true);
    expect(isValidDomainFormat('sub.domain.com')).toBe(true);
    expect(isValidDomainFormat('example.co.uk')).toBe(true);
    expect(isValidDomainFormat('a-b.com')).toBe(true);
    expect(isValidDomainFormat('123.com')).toBe(true);
  });

  it('should reject domains without dot', () => {
    expect(isValidDomainFormat('gmail')).toBe(false);
    expect(isValidDomainFormat('localhost')).toBe(false);
  });

  it('should reject domains with invalid characters', () => {
    expect(isValidDomainFormat('gm ail.com')).toBe(false);
    expect(isValidDomainFormat('gm_ail.com')).toBe(false);
    expect(isValidDomainFormat('gmail!.com')).toBe(false);
  });

  it('should reject domains with consecutive dots', () => {
    expect(isValidDomainFormat('gmail..com')).toBe(false);
  });

  it('should reject domains starting/ending with hyphen', () => {
    expect(isValidDomainFormat('-gmail.com')).toBe(false);
    expect(isValidDomainFormat('gmail-.com')).toBe(false);
  });

  it('should reject domains starting/ending with dot', () => {
    expect(isValidDomainFormat('.gmail.com')).toBe(false);
  });

  it('should reject empty input', () => {
    expect(isValidDomainFormat('')).toBe(false);
    expect(isValidDomainFormat(null as unknown as string)).toBe(false);
  });

  it('should reject overly long domains', () => {
    const longDomain = 'a'.repeat(300) + '.com';
    expect(isValidDomainFormat(longDomain)).toBe(false);
  });

  it('should reject labels longer than 63 characters', () => {
    const longLabel = 'a'.repeat(64) + '.com';
    expect(isValidDomainFormat(longLabel)).toBe(false);
  });
});
