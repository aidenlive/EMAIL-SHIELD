#!/usr/bin/env node

/**
 * Build Domains Script
 * Merges all domain list files and creates a compiled JSON for fast loading
 */

import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DOMAINS_DIR = join(__dirname, '..', 'src', 'domains');
const OUTPUT_FILE = join(DOMAINS_DIR, 'compiled.json');

/**
 * Normalize a domain name
 */
function normalizeDomain(domain) {
  if (!domain || typeof domain !== 'string') {
    return '';
  }

  let normalized = domain.trim().toLowerCase();

  // Remove trailing dot (FQDN format)
  if (normalized.endsWith('.')) {
    normalized = normalized.slice(0, -1);
  }

  return normalized;
}

/**
 * Parse a domain file and extract domains
 */
function parseDomainFile(filePath) {
  const domains = new Set();
  const content = readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    // Skip empty lines and comments
    if (trimmed && !trimmed.startsWith('#')) {
      const normalized = normalizeDomain(trimmed);
      if (normalized && normalized.includes('.')) {
        domains.add(normalized);
      }
    }
  }

  return domains;
}

/**
 * Main build function
 */
function build() {
  console.log('Building disposable domain database...');
  console.log(`Domains directory: ${DOMAINS_DIR}`);

  const allDomains = new Set();

  // Find all .txt files in the domains directory
  if (!existsSync(DOMAINS_DIR)) {
    console.error(`Domains directory not found: ${DOMAINS_DIR}`);
    process.exit(1);
  }

  const files = readdirSync(DOMAINS_DIR).filter(f => f.endsWith('.txt'));

  console.log(`Found ${files.length} domain list files`);

  for (const file of files) {
    const filePath = join(DOMAINS_DIR, file);
    console.log(`  Processing: ${file}`);

    const domains = parseDomainFile(filePath);
    console.log(`    Found ${domains.size} domains`);

    for (const domain of domains) {
      allDomains.add(domain);
    }
  }

  // Convert to sorted array
  const sortedDomains = Array.from(allDomains).sort();

  console.log(`\nTotal unique domains: ${sortedDomains.length}`);

  // Write compiled JSON
  writeFileSync(OUTPUT_FILE, JSON.stringify(sortedDomains, null, 0));
  console.log(`Compiled database written to: ${OUTPUT_FILE}`);

  // Stats
  const stats = {
    totalDomains: sortedDomains.length,
    sourceFiles: files.length,
    compiledSize: readFileSync(OUTPUT_FILE).length,
    timestamp: new Date().toISOString(),
  };

  console.log('\nBuild Stats:');
  console.log(`  Total domains: ${stats.totalDomains}`);
  console.log(`  Source files: ${stats.sourceFiles}`);
  console.log(`  Compiled size: ${(stats.compiledSize / 1024).toFixed(2)} KB`);
  console.log(`  Timestamp: ${stats.timestamp}`);
}

build();
