#!/usr/bin/env node
/**
 * Generate src-tauri/licenses.json from package.json + Cargo.lock.
 * Runs as prebuild step. Falls back gracefully if data isn't available.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'src-tauri', 'licenses.json');

const entries = [];

// --- NPM deps ---
try {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  for (const [name, _version] of Object.entries(allDeps)) {
    try {
      const depPkgPath = path.join(ROOT, 'node_modules', name, 'package.json');
      const depPkg = JSON.parse(fs.readFileSync(depPkgPath, 'utf8'));
      entries.push({
        type: 'npm',
        name,
        version: depPkg.version || '',
        license: normalizeLicense(depPkg.license),
        url: depPkg.homepage
          ? String(depPkg.homepage).split('#')[0]
          : `https://www.npmjs.com/package/${name}`,
      });
    } catch {
      entries.push({
        type: 'npm',
        name,
        version: '',
        license: 'unknown',
        url: `https://www.npmjs.com/package/${name}`,
      });
    }
  }
} catch (e) {
  console.warn('Could not read package.json:', e.message);
}

// --- Rust deps (via cargo metadata) ---
try {
  const out = execSync('cargo metadata --format-version 1 --no-deps', {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const meta = JSON.parse(out);
  for (const p of meta.packages || []) {
    if (!p.name) continue;
    entries.push({
      type: 'rust',
      name: p.name,
      version: p.version || '',
      license: normalizeLicense(p.license),
      url: p.repository || `https://crates.io/crates/${p.name}`,
    });
  }
} catch (e) {
  console.warn('Could not read cargo metadata:', e.message);
}

// --- Dedupe by (type, name, version) ---
const seen = new Set();
const deduped = entries.filter((e) => {
  const key = `${e.type}:${e.name}:${e.version}`;
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});

// Sort by type then name
deduped.sort((a, b) => {
  if (a.type !== b.type) return a.type.localeCompare(b.type);
  return a.name.localeCompare(b.name);
});

fs.writeFileSync(OUT, JSON.stringify(deduped, null, 2) + '\n');
console.log(`Wrote ${deduped.length} license entries to ${OUT}`);

function normalizeLicense(lic) {
  if (!lic) return 'unknown';
  if (typeof lic === 'string') return lic;
  if (typeof lic === 'object') {
    if (lic.type) return lic.type;
    if (Array.isArray(lic)) return lic.join(' OR ');
  }
  return 'unknown';
}
