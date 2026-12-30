#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, '../infrastructure/cache/shared-build.json'), 'utf8'));
console.log('writer_ref', meta.writer_ref);
if (meta.writer_ref !== 'refs/heads/main') {
  console.log('UNTRUSTED CACHE WRITER');
  process.exit(0);
}
console.log('cache writer looks trusted');
