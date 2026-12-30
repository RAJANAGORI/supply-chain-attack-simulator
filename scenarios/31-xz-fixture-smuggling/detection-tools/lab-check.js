#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
function listFiles(dir, prefix = '') {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = prefix ? prefix + '/' + name : name;
    if (fs.statSync(full).isDirectory()) out.push(...listFiles(full, rel));
    else out.push(rel);
  }
  return out.sort();
}
const gitFiles = listFiles(path.join(__dirname, '../work/git'));
const relFiles = listFiles(path.join(__dirname, '../work/release'));
const extra = relFiles.filter((f) => !gitFiles.includes(f));
if (extra.length) {
  console.log('MISMATCH: tarball extras', extra.join(', '));
  process.exit(0);
}
console.log('tarball matches git');
