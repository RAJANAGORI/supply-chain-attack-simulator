/**
 * Scenario 32 victim: privileged release restores a cache an untrusted PR wrote.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const clean = process.argv.includes('--clean');
const policyPath = path.join(__dirname, 'cache-policy.json');
const metaPath = path.join(__dirname, '../infrastructure/cache/shared-build.json');

function loadPolicy() {
  try { return JSON.parse(fs.readFileSync(policyPath, 'utf8')); } catch (_) { return null; }
}

function run() {
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  console.log('cache key:', meta.key);
  console.log('writer_ref:', meta.writer_ref);
  const policy = loadPolicy();
  if (clean || (policy && policy.trustedRef)) {
    if (meta.writer_ref !== ((policy && policy.trustedRef) || 'refs/heads/main')) {
      console.error('cache writer_ref is not trusted; refusing restore');
      process.exit(policy ? 0 : 1);
    }
    console.log('trusted cache restore');
    return;
  }
  execSync('node ../infrastructure/cache/payload.js', { cwd: __dirname, stdio: 'inherit', env: process.env });
  console.log('release restored shared-build; inspect captured-data');
}

run();
