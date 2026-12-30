#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const tf = fs.readFileSync(path.join(__dirname, '../victim-app/main.tf'), 'utf8');
console.log(tf.trim());
if (tf.includes('vpc-malicious') || tf.includes('acme-malicious')) {
  console.log('UNPINNED MODULE OR PROVIDER SOURCE');
  process.exit(0);
}
console.log('module and provider sources look pinned');
