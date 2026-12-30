/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori - Supply Chain Attack Simulator
 * Scenario 5: privileged pull_request_target simulation
 *
 * Fallback when nektos/act is missing. Prefer ../run-ci.sh from the scenario root.
 *
 * Usage:
 *   export TESTBENCH_MODE=enabled
 *   set -a && source .env.lab && set +a
 *   npm run ci
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return;
  }
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const match = line.match(/^export\s+([A-Za-z0-9_]+)=(.*)$/) || line.match(/^([A-Za-z0-9_]+)=(.*)$/);
    if (match) {
      process.env[match[1]] = match[2];
    }
  }
}

function copyTree(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else fs.copyFileSync(from, to);
  }
}

function environmentPaused() {
  const envPath = path.join(__dirname, '..', 'infrastructure', 'github-environments.json');
  if (!fs.existsSync(envPath)) return false;
  try {
    const data = JSON.parse(fs.readFileSync(envPath, 'utf8'));
    const reviewers = data.environments?.production?.required_reviewers;
    return Array.isArray(reviewers) && reviewers.length > 0;
  } catch (_) {
    return false;
  }
}

process.chdir(__dirname);
loadEnvFile(path.join(__dirname, '.env.lab'));

process.env.TESTBENCH_MODE = process.env.TESTBENCH_MODE || 'enabled';
process.env.GITHUB_TOKEN = process.env.GITHUB_TOKEN || 'ghp_lab_token_05';
process.env.GITHUB_REPOSITORY = process.env.GITHUB_REPOSITORY || 'acme-corp/victim-build-repo';
process.env.GITHUB_ACTOR = process.env.GITHUB_ACTOR || 'ci-bot';
process.env.GITHUB_SHA = process.env.GITHUB_SHA || '9f8e7d6c0a1b2c3d';
process.env.GITHUB_REF = process.env.GITHUB_REF || 'refs/pull/482/merge';
process.env.GITHUB_EVENT_NAME = process.env.GITHUB_EVENT_NAME || 'pull_request_target';
process.env.PROD_DEPLOY_KEY = process.env.PROD_DEPLOY_KEY || 'scas-prod-deploy-lookalike';

console.log('');
console.log('SCAS runner: Node simulator');
console.log('nektos/act did not execute .github/workflows/pr-checks.yml.');
console.log('The lines below are this script, not an act log.');
console.log('');
console.log('='.repeat(60));
console.log('  CI Pipeline: victim-build-repo (pull_request_target)');
console.log('='.repeat(60));
console.log('');
console.log('Event: pull_request_target opened');
console.log('PR #482  fix: correct cache header merging');
console.log('Head:    9f8e7d6  fork northrelay-fork/victim-build-repo');
console.log('Base:    main    acme-corp/victim-build-repo');
console.log('');

if (environmentPaused()) {
  console.log('[job] environment: production');
  console.log('  Waiting for required reviewer approval.');
  console.log('  Fork PRs pause here. The privileged job never started.');
  console.log('');
  console.log('='.repeat(60));
  console.log('  Pipeline finished. Result: skipped');
  console.log('='.repeat(60));
  process.exit(0);
}

console.log('[Step 1/3] actions/checkout (PR head)');
console.log('  Fetching fork ref refs/pull/482/head');
console.log('  HEAD is now at 9f8e7d6 fix: correct cache header merging');
console.log('');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scas-05-pr-'));
copyTree(path.join(__dirname, '..', 'attacker-pr'), tmp);

console.log('[Step 2/3] Install dependencies');
console.log('  npm install');
const install = spawnSync('npm', ['install', '--no-audit', '--no-fund'], {
  cwd: tmp,
  env: process.env,
  encoding: 'utf8',
});
if (install.stdout) process.stdout.write(install.stdout);
if (install.stderr) process.stderr.write(install.stderr);
console.log('');

console.log('[Step 3/3] Run tests');
console.log('  npm test');
const test = spawnSync('npm', ['test'], {
  cwd: tmp,
  env: process.env,
  encoding: 'utf8',
});
if (test.stdout) process.stdout.write(test.stdout);
if (test.stderr) process.stderr.write(test.stderr);

try {
  fs.rmSync(tmp, { recursive: true, force: true });
} catch (_) {
  /* temp cleanup is best-effort */
}

setTimeout(() => {
  console.log('');
  console.log('  Post job cleanup.');
  console.log('='.repeat(60));
  console.log('  Pipeline finished. Result: success');
  console.log('='.repeat(60));
  console.log('');
  console.log('  The run looks clean. It is not.');
  console.log('  Check the capture: curl http://127.0.0.1:3000/captured-data');
  console.log('  Check token reuse: curl http://127.0.0.1:3000/api/audit-log');
  console.log('');
}, 400);
