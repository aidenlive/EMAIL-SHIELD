#!/usr/bin/env node

/**
 * Update Domains Script
 * Fetches the latest disposable email domain lists from public sources
 */

import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import https from 'https';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DOMAINS_DIR = join(__dirname, '..', 'src', 'domains');
const EXTERNAL_DIR = join(DOMAINS_DIR, 'external');

// Public disposable email domain sources
const SOURCES = [
  {
    name: 'disposable-email-domains',
    url: 'https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/master/disposable_email_blocklist.conf',
    output: 'external-disposable.txt',
  },
  {
    name: 'ivolo-disposable-email-domains',
    url: 'https://raw.githubusercontent.com/ivolo/disposable-email-domains/master/index.json',
    output: 'external-ivolo.txt',
    isJson: true,
  },
  {
    name: 'martenson-disposable-domains',
    url: 'https://raw.githubusercontent.com/martenson/disposable-email-domains/master/disposable_email_blocklist.conf',
    output: 'external-martenson.txt',
  },
];

/**
 * Fetch content from a URL
 */
function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, { timeout: 30000 }, (response) => {
      // Handle redirects
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        return fetchUrl(response.headers.location).then(resolve).catch(reject);
      }

      if (response.statusCode !== 200) {
        reject(new Error(`HTTP ${response.statusCode}: ${url}`));
        return;
      }

      let data = '';
      response.on('data', (chunk) => { data += chunk; });
      response.on('end', () => resolve(data));
      response.on('error', reject);
    });

    request.on('error', reject);
    request.on('timeout', () => {
      request.destroy();
      reject(new Error(`Timeout: ${url}`));
    });
  });
}

/**
 * Parse domain content (handles both plain text and JSON)
 */
function parseDomains(content, isJson = false) {
  const domains = new Set();

  if (isJson) {
    try {
      const parsed = JSON.parse(content);
      const domainList = Array.isArray(parsed) ? parsed : [];
      for (const domain of domainList) {
        if (typeof domain === 'string') {
          const normalized = domain.trim().toLowerCase();
          if (normalized && normalized.includes('.')) {
            domains.add(normalized);
          }
        }
      }
    } catch (e) {
      console.error(`Failed to parse JSON: ${e.message}`);
    }
  } else {
    const lines = content.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && !trimmed.startsWith('//')) {
        const normalized = trimmed.toLowerCase();
        if (normalized.includes('.')) {
          domains.add(normalized);
        }
      }
    }
  }

  return Array.from(domains).sort();
}

/**
 * Save domains to file
 */
function saveDomainsToFile(domains, filePath, sourceName) {
  const header = `# Disposable Email Domains
# Source: ${sourceName}
# Updated: ${new Date().toISOString()}
# Count: ${domains.length}

`;

  const content = header + domains.join('\n') + '\n';
  writeFileSync(filePath, content, 'utf-8');
}

/**
 * Main update function
 */
async function update() {
  console.log('Updating disposable email domain lists...\n');

  // Ensure external directory exists
  if (!existsSync(EXTERNAL_DIR)) {
    mkdirSync(EXTERNAL_DIR, { recursive: true });
  }

  const results = [];

  for (const source of SOURCES) {
    console.log(`Fetching: ${source.name}`);
    console.log(`  URL: ${source.url}`);

    try {
      const content = await fetchUrl(source.url);
      const domains = parseDomains(content, source.isJson);

      const outputPath = join(EXTERNAL_DIR, source.output);
      saveDomainsToFile(domains, outputPath, source.name);

      console.log(`  ✓ Downloaded ${domains.length} domains`);
      console.log(`  ✓ Saved to: ${source.output}`);

      results.push({
        name: source.name,
        status: 'success',
        count: domains.length,
      });
    } catch (error) {
      console.log(`  ✗ Failed: ${error.message}`);
      results.push({
        name: source.name,
        status: 'failed',
        error: error.message,
      });
    }

    console.log('');
  }

  // Summary
  console.log('\n=== Update Summary ===');
  const successful = results.filter(r => r.status === 'success');
  const failed = results.filter(r => r.status === 'failed');

  console.log(`Successful: ${successful.length}`);
  console.log(`Failed: ${failed.length}`);

  if (successful.length > 0) {
    const totalDomains = successful.reduce((sum, r) => sum + r.count, 0);
    console.log(`Total domains downloaded: ${totalDomains}`);
    console.log('\nRun "npm run merge-domains" to merge external domains with the main list.');
    console.log('Then run "npm run build" to compile the database.');
  }

  if (failed.length > 0) {
    console.log('\nFailed sources:');
    for (const f of failed) {
      console.log(`  - ${f.name}: ${f.error}`);
    }
    process.exit(1);
  }
}

update().catch((error) => {
  console.error('Update failed:', error);
  process.exit(1);
});
