'use strict';

// SCAS-FP-RN-8d4f2c9a1e7b3065
// Simulates checking out a fork PR head. Real GitHub would fetch
// refs/pull/482/head. Locally we copy attacker-pr/ into the workspace.

const fs = require('fs');
const path = require('path');

const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
const prRoot = path.resolve(__dirname, '../../../attacker-pr');

function copyTree(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyTree(from, to);
    } else {
      fs.copyFileSync(from, to);
    }
  }
}

console.log('[scas-act-stub] Fetching fork ref refs/pull/482/head');
console.log('[scas-act-stub] From github.com:northrelay-fork/victim-build-repo');
copyTree(prRoot, workspace);
console.log('[scas-act-stub] HEAD is now at 9f8e7d6 fix: correct cache header merging');
