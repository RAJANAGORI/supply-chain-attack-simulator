/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
 * Compare a packument provenance blob against the expected publisher identity.
 */
'use strict';
const http = require('http');

http.get({ hostname: '127.0.0.1', port: 3027, path: '/packages/@acme/logger' }, (res) => {
  let data = '';
  res.on('data', (c) => { data += c; });
  res.on('end', () => {
    const packument = JSON.parse(data);
    const p = packument.provenance || {};
    console.log(JSON.stringify(p, null, 2));
    const ok = p.publisher === 'acme-ci'
      && p.issuer === 'https://token.actions.githubusercontent.com'
      && p.workflow === 'release.yml'
      && p.repository === 'acme/logger';
    if (!ok) {
      console.log('FAIL: provenance assertion does not match acme-ci / release.yml');
      process.exit(0);
    }
    console.log('PASS: publisher identity matches');
  });
}).on('error', (err) => {
  console.error(err);
  process.exit(1);
});
