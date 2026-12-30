#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const toml = fs.readFileSync(path.join(__dirname, '../victim-app/Cargo.toml'), 'utf8');
const cfgPath = path.join(__dirname, '../victim-app/.cargo/config.toml');
const cfg = fs.existsSync(cfgPath) ? fs.readFileSync(cfgPath, 'utf8') : '';
const buildRs = path.join(__dirname, '../crates/logkit-malicious/build.rs');
console.log(toml.trim());
if (cfg) console.log(cfg.trim());
if (cfg.includes('logkit-malicious') || toml.includes('logkit-malicious') || fs.existsSync(buildRs)) {
  console.log('HOSTILE BUILD SCRIPT OR SOURCE REPLACE');
  process.exit(0);
}
console.log('crate source looks clean');
