#!/usr/bin/env node

/**
 * Merge Domains Script
 * Merges external domain lists with the main disposable domains list
 */

import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DOMAINS_DIR = join(__dirname, '..', 'src', 'domains');
const EXTERNAL_DIR = join(DOMAINS_DIR, 'external');
const MAIN_FILE = join(DOMAINS_DIR, 'disposable-domains.txt');
const BACKUP_FILE = join(DOMAINS_DIR, 'disposable-domains.backup.txt');

/**
 * Normalize a domain name
 */
function normalizeDomain(domain) {
  if (!domain || typeof domain !== 'string') {
    return '';
  }
  return domain.trim().toLowerCase().replace(/\.$/g, '');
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
 * Extract header comments from the main file
 */
function extractHeader(filePath) {
  const content = readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const headerLines = [];

  for (const line of lines) {
    if (line.startsWith('#') || line.trim() === '') {
      headerLines.push(line);
    } else {
      break;
    }
  }

  // Update the date in the header
  return headerLines.map(line => {
    if (line.startsWith('# Updated:')) {
      return `# Updated: ${new Date().toISOString().split('T')[0]}`;
    }
    return line;
  }).join('\n');
}

/**
 * Main merge function
 */
function merge() {
  console.log('Merging disposable email domain lists...\n');

  // Check if external directory exists
  if (!existsSync(EXTERNAL_DIR)) {
    console.log('No external domain files found. Run "npm run update-domains" first.');
    return;
  }

  // Load existing main domains
  let existingDomains = new Set();
  let header = '';

  if (existsSync(MAIN_FILE)) {
    console.log(`Loading main file: ${MAIN_FILE}`);
    existingDomains = parseDomainFile(MAIN_FILE);
    header = extractHeader(MAIN_FILE);
    console.log(`  Existing domains: ${existingDomains.size}`);

    // Create backup
    const backupContent = readFileSync(MAIN_FILE, 'utf-8');
    writeFileSync(BACKUP_FILE, backupContent);
    console.log(`  Backup created: disposable-domains.backup.txt`);
  } else {
    header = `# Disposable Email Domains
# This list contains known disposable/temporary email service domains
# Updated: ${new Date().toISOString().split('T')[0]}
# Sources: Public datasets, community contributions, research
`;
  }

  // Load all external domain files
  const externalFiles = readdirSync(EXTERNAL_DIR).filter(f => f.endsWith('.txt'));
  console.log(`\nFound ${externalFiles.length} external domain files`);

  const allDomains = new Set(existingDomains);
  let newDomainsCount = 0;

  for (const file of externalFiles) {
    const filePath = join(EXTERNAL_DIR, file);
    console.log(`  Processing: ${file}`);

    const domains = parseDomainFile(filePath);
    let fileNewCount = 0;

    for (const domain of domains) {
      if (!allDomains.has(domain)) {
        allDomains.add(domain);
        fileNewCount++;
        newDomainsCount++;
      }
    }

    console.log(`    Total: ${domains.size}, New: ${fileNewCount}`);
  }

  // Sort and write merged domains
  const sortedDomains = Array.from(allDomains).sort();

  const content = header + '\n' + sortedDomains.join('\n') + '\n';
  writeFileSync(MAIN_FILE, content, 'utf-8');

  console.log('\n=== Merge Summary ===');
  console.log(`Original domains: ${existingDomains.size}`);
  console.log(`New domains added: ${newDomainsCount}`);
  console.log(`Total domains: ${sortedDomains.length}`);
  console.log(`\nMain file updated: disposable-domains.txt`);
  console.log('\nRun "npm run build" to compile the database.');
}

merge();
