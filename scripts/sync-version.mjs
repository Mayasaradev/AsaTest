#!/usr/bin/env node
/**
 * Sync version across package.json, Cargo.toml (workspace), tauri.conf.json.
 * Usage: node scripts/sync-version.mjs 0.2.0
 */
import fs from 'node:fs';
import path from 'node:path';

const VERSION = process.argv[2];
if (!VERSION) {
  console.error('Usage: node scripts/sync-version.mjs <version>');
  process.exit(1);
}

if (!/^\d+\.\d+\.\d+/.test(VERSION)) {
  console.error(`Invalid semver: ${VERSION}`);
  process.exit(1);
}

const root = process.cwd();

// 1. package.json
{
  const p = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(p, 'utf8'));
  pkg.version = VERSION;
  fs.writeFileSync(p, JSON.stringify(pkg, null, 2) + '\n');
  console.log(`✅ package.json → ${VERSION}`);
}

// 2. Cargo.toml workspace (only [workspace.package] version line)
{
  const p = path.join(root, 'Cargo.toml');
  let c = fs.readFileSync(p, 'utf8');
  c = c.replace(
    /(\[workspace\.package\][\s\S]*?version\s*=\s*)"[^"]+"/,
    `$1"${VERSION}"`,
  );
  fs.writeFileSync(p, c);
  console.log(`✅ Cargo.toml (workspace) → ${VERSION}`);
}

// 3. tauri.conf.json
{
  const p = path.join(root, 'src-tauri', 'tauri.conf.json');
  const cfg = JSON.parse(fs.readFileSync(p, 'utf8'));
  cfg.version = VERSION;
  fs.writeFileSync(p, JSON.stringify(cfg, null, 2) + '\n');
  console.log(`✅ src-tauri/tauri.conf.json → ${VERSION}`);
}

console.log('\nDone. Commit changes and tag the release.');
