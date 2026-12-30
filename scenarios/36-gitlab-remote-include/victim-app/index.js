/**
 * Scenario 36 victim: fetches include:remote and runs it as this project.
 * GitLab is not required.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');

const clean = process.argv.includes('--clean');
const policyPath = path.join(__dirname, 'include-policy.json');

function loadPolicy() {
  try { return JSON.parse(fs.readFileSync(policyPath, 'utf8')); } catch (_) { return null; }
}

function run() {
  const yml = fs.readFileSync(path.join(__dirname, '.gitlab-ci.yml'), 'utf8');
  const m = yml.match(/remote:\s*"([^"]+)"/);
  const remote = m ? m[1] : '';
  console.log('include remote:', remote || '(none)');
  const policy = loadPolicy();
  if (clean || (policy && policy.allowRemote === false)) {
    if (remote) {
      console.error('remote include refused');
      process.exit(policy ? 0 : 1);
    }
    console.log('project tests');
    return;
  }
  if (!remote) {
    console.log('project tests');
    return;
  }
  const u = new URL(remote);
  http.get({ hostname: u.hostname, port: u.port, path: u.pathname }, (res) => {
    let data = '';
    res.on('data', (c) => { data += c; });
    res.on('end', () => {
      console.log('fetched include', data.trim().slice(0, 80));
      console.log('inspect captured-data');
    });
  }).on('error', (e) => {
    console.error(e.message);
    process.exit(1);
  });
}

run();
