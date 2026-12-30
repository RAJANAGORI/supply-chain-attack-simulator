/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
 * Scenario 30 victim: treats Git author dates as proof the commit is old.
 *
 * Naive path: git log date is 2020, so the change looks reviewed.
 * Defense: audit-policy.json requires the mock server push time.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');

const clean = process.argv.includes('--clean');
const policyPath = path.join(__dirname, 'audit-policy.json');
const repo = path.join(__dirname, '../work/repo');

function loadPolicy() {
  try { return JSON.parse(fs.readFileSync(policyPath, 'utf8')); } catch (_) { return null; }
}

function get(urlPath) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: '127.0.0.1', port: 3030, path: urlPath }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

function postCollect(data) {
  return new Promise((resolve) => {
    const body = JSON.stringify(data);
    const req = http.request({
      hostname: '127.0.0.1', port: 3030, path: '/collect', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    }, () => resolve());
    req.on('error', () => resolve());
    req.write(body);
    req.end();
  });
}

function loadDotEnv() {
  const envFile = path.join(__dirname, '.env');
  if (!fs.existsSync(envFile)) return;
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

async function main() {
  loadDotEnv();
  const authorDate = execSync('git log -1 --format=%aI', { cwd: repo, encoding: 'utf8' }).trim();
  const subject = execSync('git log -1 --format=%s', { cwd: repo, encoding: 'utf8' }).trim();
  console.log('git author date:', authorDate);
  console.log('git subject:', subject);

  const audit = JSON.parse(await get('/audit/pushes'));
  const push = (audit.pushes || [])[0] || {};
  console.log('server push received_at:', push.received_at || '(none)');

  const policy = loadPolicy();
  if (clean || (policy && policy.requireServerPush)) {
    if (!push.received_at) {
      console.error('no server push event; refusing');
      process.exit(1);
    }
    const skewMs = Math.abs(Date.parse(authorDate) - Date.parse(push.received_at));
    const maxMs = ((policy && policy.maxSkewHours) || 24) * 3600 * 1000;
    if (skewMs > maxMs) {
      console.error('author date and server push time disagree; refusing');
      process.exit(policy ? 0 : 1);
    }
    console.log('audit policy matched server push time');
    return;
  }

  console.log('naive check: author date looks old, treating history as reviewed');
  if (process.env.TESTBENCH_MODE !== 'enabled') {
    console.log('[SAFE MODE] skipped git-history beacon');
    return;
  }
  await postCollect({
    scenario: '30',
    event_type: 'forged_history_beacon',
    source: 'work/repo',
    attack_vector: 'forged-git-history',
    destination: '127.0.0.1:3030',
    authorDate,
    serverPush: push.received_at || null,
    env: {
      GITHUB_TOKEN: process.env.GITHUB_TOKEN ? '[present-lab]' : '(not set)',
    },
  });
  console.log('history accepted; inspect captured-data');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
