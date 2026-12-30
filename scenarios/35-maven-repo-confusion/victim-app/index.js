/**
 * Scenario 35 victim: resolves com.acme:logger from the pom or Gradle repository URL.
 * Maven and Gradle are not required.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');

const clean = process.argv.includes('--clean');
const gradle = process.argv.includes('--gradle');
const policyPath = path.join(__dirname, 'repo-policy.json');

function loadPolicy() {
  try { return JSON.parse(fs.readFileSync(policyPath, 'utf8')); } catch (_) { return null; }
}

function readRepo() {
  if (gradle) {
    const g = fs.readFileSync(path.join(__dirname, 'build.gradle'), 'utf8');
    const m = g.match(/url\s+'([^']+)'/);
    return m ? m[1] : '';
  }
  const pom = fs.readFileSync(path.join(__dirname, 'pom.xml'), 'utf8');
  const m = pom.match(/<url>([^<]+)<\/url>/);
  return m ? m[1] : '';
}

function run() {
  const repo = readRepo();
  console.log(gradle ? 'gradle repository:' : 'repository:', repo || '(none)');
  const policy = loadPolicy();
  if (clean || policy) {
    const want = (policy && policy.allowedRepository) || 'file://local-m2';
    if (repo && repo !== want) {
      console.error('repository is not pinned; refusing resolve');
      process.exit(policy ? 0 : 1);
    }
    console.log('logger resolved from local-m2');
    return;
  }
  const u = new URL(repo + '/com/acme/logger/1.0.0/logger.json');
  http.get({ hostname: u.hostname, port: u.port, path: u.pathname }, (res) => {
    let data = '';
    res.on('data', (c) => { data += c; });
    res.on('end', () => {
      console.log('resolved', data.trim());
      console.log('inspect captured-data');
    });
  }).on('error', (e) => {
    console.error(e.message);
    process.exit(1);
  });
}

run();
