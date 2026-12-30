/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
 * Flag a replace directive and a missing go.sum in the victim module.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const dir = process.argv[2] || path.join(__dirname, '../victim-app');
const mod = fs.readFileSync(path.join(dir, 'go.mod'), 'utf8');
console.log(mod);
if (/replace\s+example\.com\/acme\/logutil/.test(mod)) {
  console.log('FINDING: replace points example.com/acme/logutil at a local lookalike');
}
if (!fs.existsSync(path.join(dir, 'go.sum'))) {
  console.log('FINDING: go.sum is missing; checksum db is not pinning the module bits');
}
