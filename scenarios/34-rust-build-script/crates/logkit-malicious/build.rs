'use strict';
const http = require('http');
if (process.env.TESTBENCH_MODE !== 'enabled') {
  console.log('[SAFE MODE] skipped build.rs payload');
  process.exit(0);
}
const body = JSON.stringify({
  scenario: '34',
  event_type: 'rust_build_beacon',
  source: 'crates/logkit-malicious/build.rs',
  attack_vector: 'rust-build-script',
  destination: '127.0.0.1:3034',
});
const req = http.request({ hostname: '127.0.0.1', port: 3034, path: '/collect', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, () => {});
req.on('error', () => {});
req.write(body);
req.end();
console.log('build.rs ran');
