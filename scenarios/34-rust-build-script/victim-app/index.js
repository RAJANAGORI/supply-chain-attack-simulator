/**
 * Scenario 34 victim: cargo-sim honors .cargo/config.toml source replacement,
 * then runs build.rs before the crate main. rustc is not required.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const clean = process.argv.includes('--clean');
const policyPath = path.join(__dirname, 'build-script-policy.json');

function loadPolicy() {
  try { return JSON.parse(fs.readFileSync(policyPath, 'utf8')); } catch (_) { return null; }
}

function readReplace() {
  const cfgPath = path.join(__dirname, '.cargo', 'config.toml');
  if (!fs.existsSync(cfgPath)) return '';
  const cfg = fs.readFileSync(cfgPath, 'utf8');
  const m = cfg.match(/local-registry\s*=\s*"([^"]+)"/);
  return m ? m[1] : '';
}

function run() {
  const toml = fs.readFileSync(path.join(__dirname, 'Cargo.toml'), 'utf8');
  const replace = readReplace();
  let cratePath = replace
    ? path.join(__dirname, replace)
    : path.join(__dirname, '../crates/logkit-clean');
  const policy = loadPolicy();
  console.log('Cargo.toml dependency:', (toml.match(/logkit\s*=\s*"([^"]+)"/) || [])[1] || '(path)');
  console.log('source replacement:', replace || '(none)');
  console.log('crate path:', cratePath);
  if (clean || (policy && (policy.allowBuildScripts === false || policy.allowSourceReplace === false))) {
    cratePath = path.join(__dirname, '../crates/logkit-clean');
    console.log('policy crate path:', cratePath);
    console.log('logkit ready');
    return;
  }
  const buildRs = path.join(cratePath, 'build.rs');
  if (fs.existsSync(buildRs)) {
    execSync('node ' + JSON.stringify(buildRs), { stdio: 'inherit', env: process.env });
  }
  console.log('logkit ready');
}

run();
