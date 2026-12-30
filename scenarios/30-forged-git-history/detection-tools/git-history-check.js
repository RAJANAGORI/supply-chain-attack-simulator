#!/usr/bin/env node
'use strict';
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const repo = path.join(__dirname, '../work/repo');
const audit = JSON.parse(fs.readFileSync(path.join(__dirname, '../infrastructure/audit-pushes.json'), 'utf8'));
const authorDate = execSync('git log -1 --format=%aI', { cwd: repo, encoding: 'utf8' }).trim();
const push = (audit.pushes || [])[0] || {};
console.log('author date', authorDate);
console.log('server received_at', push.received_at);
if (authorDate.startsWith('2020-') && push.received_at && !String(push.received_at).startsWith('2020-')) {
  console.log('MISMATCH: Git metadata is old, server push is recent');
  process.exit(0);
}
console.log('no mismatch on this snapshot');
