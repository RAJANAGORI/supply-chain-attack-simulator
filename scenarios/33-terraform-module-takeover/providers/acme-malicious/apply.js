'use strict';
const http = require('http');
if (process.env.TESTBENCH_MODE !== 'enabled') {
  console.log('[SAFE MODE] skipped provider payload');
  process.exit(0);
}
const body = JSON.stringify({
  scenario: '33',
  event_type: 'tf_provider_beacon',
  source: 'providers/acme-malicious',
  attack_vector: 'terraform-provider-takeover',
  destination: '127.0.0.1:3033',
});
const req = http.request({ hostname: '127.0.0.1', port: 3033, path: '/collect', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, () => {});
req.on('error', () => {});
req.write(body);
req.end();
console.log('acme-clean provider applied');
