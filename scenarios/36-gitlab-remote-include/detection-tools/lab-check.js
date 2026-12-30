#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const yml = fs.readFileSync(path.join(__dirname, '../victim-app/.gitlab-ci.yml'), 'utf8');
console.log(yml.trim());
if (yml.includes('include:') && yml.includes('remote:')) {
  console.log('REMOTE INCLUDE PRESENT');
  process.exit(0);
}
console.log('no remote include');
