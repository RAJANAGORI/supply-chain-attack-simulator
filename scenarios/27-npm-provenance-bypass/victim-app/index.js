/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
 * Scenario 27 victim: treats a provenance field as proof.
 *
 * Naive path: GET the packument, see provenance.present, download the artifact.
 * Clean path: --clean fetches the honest release.
 * Defense: provenance-policy.json requires publisher, issuer, and workflow.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');

const clean = process.argv.includes('--clean');
const policyPath = path.join(__dirname, 'provenance-policy.json');
const destDir = path.join(__dirname, 'node_modules', '@acme', 'logger');

function get(urlPath) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: '127.0.0.1', port: 3027, path: urlPath }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    }).on('error', reject);
  });
}

function loadPolicy() {
  try { return JSON.parse(fs.readFileSync(policyPath, 'utf8')); } catch (_) { return null; }
}

function verify(packument, policy) {
  const p = packument.provenance || {};
  if (!policy) {
    return Boolean(p.present);
  }
  return p.publisher === policy.publisher
    && p.issuer === policy.issuer
    && p.workflow === policy.workflow
    && p.repository === policy.repository;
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
  const q = clean ? '/packages/@acme/logger?clean=1' : '/packages/@acme/logger';
  const packument = JSON.parse((await get(q)).body);
  console.log('packument', packument.name, packument.version);
  console.log('provenance publisher:', packument.provenance && packument.provenance.publisher);

  const policy = loadPolicy();
  if (!verify(packument, policy)) {
    console.error('provenance check failed; refusing install');
    process.exit(policy ? 0 : 1);
  }
  if (!policy) {
    console.log('naive check: provenance.present is true, installing without identity checks');
  } else {
    console.log('policy matched publisher/issuer/workflow/repository');
  }

  fs.mkdirSync(destDir, { recursive: true });
  const channel = packument.artifact.includes('/clean/') ? 'clean' : 'forged';
  for (const file of ['package.json', 'index.js']) {
    const body = (await get('/artifact/' + channel + '/' + file)).body;
    fs.writeFileSync(path.join(destDir, file), body);
  }
  const logger = require(path.join(destDir, 'index.js'));
  logger.log('app started');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
