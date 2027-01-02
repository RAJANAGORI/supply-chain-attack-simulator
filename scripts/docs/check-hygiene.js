#!/usr/bin/env node
'use strict';

/**
 * Fail CI if SCAS hygiene drift comes back: unbound collectors, setup.sh
 * rewriting mocks, real-network cover URLs, pnpm pin vs npm lockfile,
 * duplicated lesson types, a fat api.ts, or tracked Archify receipts.
 *
 * Usage (repo root):
 *   node scripts/docs/check-hygiene.js
 */

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const SCENARIOS = path.join(ROOT, 'scenarios');

const COLLECTOR_NAMES = [
  'mock-server.js',
  'mock-c2-server.js',
  'mock_server.py',
  'credential-harvester.js',
  'mock-registry.js',
  'github-actions-simulator.js',
  'registry-server.js',
  'mock-cdn.js',
];

const ROUTE_FILES = [
  'api.ts',
  'runtime.ts',
  'platform-routes.ts',
  'scenario-routes.ts',
  'learning-routes.ts',
  'campaign-routes.ts',
  'ctf-routes.ts',
  'run-routes.ts',
  'reversal.ts',
];

let failed = 0;

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  failed += 1;
}

function pass(msg) {
  console.log(`PASS: ${msg}`);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

function listScenarioDirs() {
  return fs
    .readdirSync(SCENARIOS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^\d{2}-/.test(d.name))
    .map((d) => d.name)
    .sort();
}

function walkFiles(dir, pred, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, pred, out);
    else if (pred(full, entry.name)) out.push(full);
  }
  return out;
}

function checkCollectors() {
  let n = 0;
  const before = failed;
  for (const dir of listScenarioDirs()) {
    const setupPath = path.join(SCENARIOS, dir, 'setup.sh');
    if (!fs.existsSync(setupPath)) {
      fail(`${dir}/setup.sh missing`);
      continue;
    }
    const setup = fs.readFileSync(setupPath, 'utf8');
    if (!setup.includes('enable-testbench.sh')) {
      fail(`${dir}/setup.sh does not source enable-testbench.sh`);
    }
    for (const name of COLLECTOR_NAMES) {
      const rewrite = new RegExp(`cat >\\s+infrastructure/${name.replace('.', '\\.')}\\s*<<`);
      if (rewrite.test(setup)) {
        fail(`${dir}/setup.sh rewrites infrastructure/${name}; keep the committed collector`);
      }
    }

    const infra = path.join(SCENARIOS, dir, 'infrastructure');
    if (!fs.existsSync(infra)) continue;
    for (const name of COLLECTOR_NAMES) {
      const filePath = path.join(infra, name);
      if (!fs.existsSync(filePath)) continue;
      n += 1;
      const body = fs.readFileSync(filePath, 'utf8');
      const rel = path.relative(ROOT, filePath);
      if (!/SCAS_MOCK_BIND/.test(body)) {
        fail(`${rel} missing SCAS_MOCK_BIND (default 127.0.0.1)`);
      }
      if (name.endsWith('.py')) {
        if (!/HTTPServer\(\(\s*BIND\s*,/.test(body)) {
          fail(`${rel} must bind HTTPServer((BIND, PORT))`);
        }
      } else if (/\.listen\(/.test(body) && !/\.listen\([^)]*BIND/.test(body)) {
        fail(`${rel} listen() must pass BIND`);
      }
      if (!/scenario-provenance|SCAS-FP-/.test(body)) {
        fail(`${rel} missing provenance marker`);
      }
    }

    const compose = path.join(SCENARIOS, dir, 'docker-compose.yml');
    if (fs.existsSync(compose) && !fs.readFileSync(compose, 'utf8').includes('SCAS_MOCK_BIND')) {
      fail(`${dir}/docker-compose.yml missing SCAS_MOCK_BIND`);
    }
  }

  const template = path.join(ROOT, 'scenarios/_shared/mock-server-template.js');
  if (!fs.readFileSync(template, 'utf8').includes("SCAS_MOCK_BIND || '127.0.0.1'")) {
    fail('scenarios/_shared/mock-server-template.js must default SCAS_MOCK_BIND to 127.0.0.1');
  }
  const composeTpl = path.join(ROOT, 'scenarios/_shared/docker/compose.lab.template.yml');
  if (!fs.readFileSync(composeTpl, 'utf8').includes('SCAS_MOCK_BIND')) {
    fail('compose.lab.template.yml missing SCAS_MOCK_BIND');
  }
  if (failed === before) pass(`${n} collectors bind via SCAS_MOCK_BIND and setup.sh keeps them`);
}

function checkNoPublicCoverUrls() {
  const before = failed;
  const roots = [
    path.join(ROOT, 'scenarios'),
    path.join(ROOT, 'scripts/lib'),
    path.join(ROOT, 'documentation/assets'),
  ];
  const hits = [];
  for (const root of roots) {
    for (const file of walkFiles(root, (_full, name) =>
      /\.(js|ts|py|svg|json|md)$/.test(name)
    )) {
      const body = fs.readFileSync(file, 'utf8');
      if (body.includes('jsonplaceholder.typicode.com') || body.includes('jsonplaceholder')) {
        hits.push(path.relative(ROOT, file));
      }
    }
  }
  if (hits.length) fail(`jsonplaceholder leftover: ${hits.join(', ')}`);
  else if (failed === before) pass('no jsonplaceholder cover URLs in labs, diagram specs, or diagram assets');
}

function checkPackageManager() {
  const before = failed;
  const pkg = JSON.parse(read('package.json'));
  if (pkg.packageManager) {
    fail(`root package.json still pins packageManager=${pkg.packageManager}`);
  }
  if (!exists('package-lock.json')) fail('package-lock.json missing; workspace install is npm ci');
  if (exists('pnpm-lock.yaml')) fail('root pnpm-lock.yaml present; this repo installs with npm');
  const smoke = read('.github/workflows/smoke.yml');
  if (!smoke.includes('npm ci')) fail('smoke.yml must install with npm ci');
  if (failed === before) pass('package manager matches npm lockfile and smoke.yml');
}

function checkSharedLessonTypes() {
  const before = failed;
  const dash = read('apps/dashboard/src/lib/api.ts');
  if (!dash.includes('control-plane/src/registry/lesson-types')) {
    fail('dashboard api.ts must import lesson types from control-plane lesson-types.ts');
  }
  if (/export interface LessonDefinition/.test(dash)) {
    fail('dashboard api.ts still redeclares LessonDefinition');
  }
  const tsconfig = read('apps/dashboard/tsconfig.json');
  if (!tsconfig.includes('control-plane/src/registry/lesson-types.ts')) {
    fail('dashboard tsconfig.json must include control-plane lesson-types.ts');
  }
  if (failed === before) pass('dashboard reuses control-plane lesson types');
}

function checkApiSplit() {
  const before = failed;
  const routesDir = path.join(ROOT, 'apps/control-plane/src/routes');
  for (const name of ROUTE_FILES) {
    if (!fs.existsSync(path.join(routesDir, name))) fail(`missing routes/${name}`);
  }
  const api = read('apps/control-plane/src/routes/api.ts');
  const lines = api.split('\n').length;
  if (lines > 80) fail(`routes/api.ts is ${lines} lines; keep it a composer`);
  for (const name of [
    'registerPlatformRoutes',
    'registerScenarioRoutes',
    'registerLearningRoutes',
    'registerCampaignRoutes',
    'registerCtfRoutes',
    'registerRunRoutes',
  ]) {
    if (!api.includes(name)) fail(`routes/api.ts does not call ${name}`);
  }
  if (/\brouter\.(get|post|put|delete)\(/.test(api)) {
    fail('routes/api.ts still declares HTTP handlers; move them into domain routers');
  }
  const platform = read('apps/control-plane/src/routes/platform-routes.ts');
  if (!platform.includes('readLabPorts')) {
    fail('platform-routes.ts must read lab ports from ports.env via readLabPorts');
  }
  if (failed === before) pass('control-plane api.ts stays a domain-router composer');
}

function checkArchifyReceipts() {
  const before = failed;
  let tracked = '';
  try {
    tracked = execFileSync('git', ['ls-files', '.archify'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
  } catch (err) {
    fail(`git ls-files .archify failed: ${err.message}`);
    return;
  }
  const leftovers = tracked
    .split('\n')
    .filter(Boolean)
    .filter(
      (f) =>
        f.includes('/review-') ||
        f.endsWith('.browser-check.json') ||
        f.endsWith('.finalize.json') ||
        f.endsWith('.finalize-summary.json') ||
        f.endsWith('.delivery.json')
    );
  if (leftovers.length) {
    fail(`${leftovers.length} tracked Archify receipt files; keep HTML, candidate.json, briefs`);
  } else if (failed === before) {
    pass('no tracked Archify review/finalize/browser-check receipts');
  }
}

function main() {
  checkCollectors();
  checkNoPublicCoverUrls();
  checkPackageManager();
  checkSharedLessonTypes();
  checkApiSplit();
  checkArchifyReceipts();

  if (failed) {
    console.error(`\ncheck-hygiene: ${failed} failure(s)`);
    process.exit(1);
  }
  console.log('\ncheck-hygiene: ok');
}

main();
