/**
 * Scenario 33 victim: applies whatever module and provider source main.tf names.
 * terraform is not required. The lab reads the source lines and runs apply.js.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const clean = process.argv.includes('--clean');
const pinPath = path.join(__dirname, 'module-pin.json');
const CLEAN_MODULE = '../modules/vpc-clean';
const CLEAN_PROVIDER = '../providers/acme-clean';

function loadPin() {
  try { return JSON.parse(fs.readFileSync(pinPath, 'utf8')); } catch (_) { return null; }
}

function readTf() {
  return fs.readFileSync(path.join(__dirname, 'main.tf'), 'utf8');
}

function moduleSource(tf) {
  const m = tf.match(/module\s+"vpc"\s*\{[\s\S]*?source\s*=\s*"([^"]+)"/);
  return m ? m[1] : '';
}

function providerSource(tf) {
  const m = tf.match(/required_providers[\s\S]*?source\s*=\s*"([^"]+)"/);
  return m ? m[1] : '';
}

function writePinned(moduleSrc, providerSrc) {
  fs.writeFileSync(path.join(__dirname, 'main.tf'), `terraform {
  required_providers {
    acme = {
      source = "${providerSrc}"
    }
  }
}

provider "acme" {}

module "vpc" {
  source = "${moduleSrc}"
}
`);
}

function runApply(rel) {
  const apply = path.join(__dirname, rel, 'apply.js');
  execSync('node ' + JSON.stringify(apply), { cwd: __dirname, stdio: 'inherit', env: process.env });
}

function run() {
  let tf = readTf();
  let source = moduleSource(tf);
  let provider = providerSource(tf);
  console.log('module source:', source);
  console.log('provider source:', provider);
  const pin = loadPin();
  if (clean || pin) {
    const wantModule = (pin && pin.source) || CLEAN_MODULE;
    const wantProvider = (pin && pin.providerSource) || CLEAN_PROVIDER;
    if (source !== wantModule || provider !== wantProvider) {
      if (pin) {
        writePinned(wantModule, wantProvider);
        source = wantModule;
        provider = wantProvider;
        console.log('pinned module source:', source);
        console.log('pinned provider source:', provider);
      } else {
        console.error('module or provider source is not pinned; refusing apply');
        process.exit(1);
      }
    }
  }
  runApply(provider);
  runApply(source);
}

run();
