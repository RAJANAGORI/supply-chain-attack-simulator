/**
 * Scenario 31 victim: builds the release tarball, not the Git tree.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync, spawnSync } = require('child_process');

const clean = process.argv.includes('--clean');
const policyPath = path.join(__dirname, 'git-match-policy.json');
const gitDir = path.join(__dirname, '../work/git');
const releaseDir = path.join(__dirname, '../work/release');

function loadPolicy() {
  try { return JSON.parse(fs.readFileSync(policyPath, 'utf8')); } catch (_) { return null; }
}

function listFiles(dir, prefix = '') {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = prefix ? prefix + '/' + name : name;
    if (fs.statSync(full).isDirectory()) out.push(...listFiles(full, rel));
    else out.push(rel);
  }
  return out.sort();
}

function runMakefileRecipes(cwd) {
  const makefile = path.join(cwd, 'Makefile');
  const lines = fs.readFileSync(makefile, 'utf8').split(/\r?\n/);
  let inAll = false;
  for (const line of lines) {
    if (/^all\s*:/.test(line)) {
      inAll = true;
      continue;
    }
    if (inAll && line && !/^\t/.test(line) && !/^ {4}/.test(line)) break;
    if (!inAll) continue;
    if (!/^\t/.test(line) && !/^ {4}/.test(line)) continue;
    let cmd = line.replace(/^\t/, '').replace(/^ {4}/, '');
    if (cmd.startsWith('@')) cmd = cmd.slice(1);
    if (!cmd) continue;
    execSync(cmd, { cwd, stdio: 'inherit', env: process.env });
  }
}

function runMake(cwd) {
  const result = spawnSync('make', { cwd, stdio: 'inherit', env: process.env });
  if (!result.error && result.status === 0) return;
  if ((result.error && result.error.code === 'ENOENT') || result.status === 127) {
    console.log('make is not on PATH; running Makefile recipes directly');
    runMakefileRecipes(cwd);
    return;
  }
  process.exit(result.status || 1);
}

function run() {
  const policy = loadPolicy();
  const gitFiles = listFiles(gitDir);
  const relFiles = listFiles(releaseDir);
  console.log('git files:', gitFiles.join(', '));
  console.log('release files:', relFiles.join(', '));
  if (clean || (policy && policy.requireGitMatch)) {
    const extra = relFiles.filter((f) => !gitFiles.includes(f));
    if (extra.length) {
      console.error('tarball has files Git does not:', extra.join(', '));
      process.exit(policy ? 0 : 1);
    }
    runMake(gitDir);
    console.log('git match policy accepted the tree');
    return;
  }
  runMake(releaseDir);
  console.log('built release tarball; inspect captured-data');
}

run();
