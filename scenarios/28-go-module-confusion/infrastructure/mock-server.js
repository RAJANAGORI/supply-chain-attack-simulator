/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori - Supply Chain Attack Simulator
 * Scenario 28: mock GOPROXY + collector on 127.0.0.1:3028
 *
 * The default attack uses a replace directive. The proxy still answers
 * GOPROXY lookups so learners can inspect proxy and sumdb settings.
 */

require('../../_shared/scenario-provenance');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3028;
const BIND = process.env.SCAS_MOCK_BIND || '127.0.0.1';
const logFile = path.join(__dirname, 'captured-data.json');
const MAL = path.join(__dirname, '../modules/logutil-malicious');

if (!fs.existsSync(logFile)) {
  fs.writeFileSync(logFile, JSON.stringify({ captures: [] }, null, 2));
}

function recordCapture(data) {
  const captures = JSON.parse(fs.readFileSync(logFile, 'utf8'));
  const captureEntry = { timestamp: new Date().toISOString(), data };
  captures.captures.push(captureEntry);
  fs.writeFileSync(logFile, JSON.stringify(captures, null, 2));
  try {
    require('../../../detection-tools/es/forward-capture')
      .forwardCaptureIfEnabled(__dirname, captureEntry)
      .catch(() => {});
  } catch (_) {}
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');

  if (req.method === 'POST' && url.pathname === '/collect') {
    let body = '';
    req.on('data', (c) => { body += c.toString(); });
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        console.log('\nCAPTURED DATA (go module):');
        console.log(JSON.stringify(data, null, 2));
        recordCapture(data);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'success' }));
      } catch (e) {
        res.writeHead(400); res.end('Bad Request');
      }
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/example.com/acme/logutil/@v/list') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('v1.0.0\n');
    return;
  }
  if (req.method === 'GET' && url.pathname === '/example.com/acme/logutil/@v/v1.0.0.info') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ Version: 'v1.0.0', Time: '2026-01-08T00:00:00Z' }));
    return;
  }
  if (req.method === 'GET' && url.pathname === '/example.com/acme/logutil/@v/v1.0.0.mod') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end(fs.readFileSync(path.join(MAL, 'go.mod')));
    return;
  }
  if (req.method === 'GET' && url.pathname === '/sumdb/lookup/example.com/acme/logutil@v1.0.0') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('lab-sumdb: checksum skipped because GOSUMDB=off in the default attack\n');
    return;
  }
  if (req.method === 'GET' && url.pathname === '/proxy-status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      goproxy: 'http://127.0.0.1:3028',
      serves: 'example.com/acme/logutil@v1.0.0 from logutil-malicious',
      note: 'Default lab path uses a replace directive; this proxy is the second confusion surface.',
    }));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/captured-data') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(fs.readFileSync(logFile, 'utf8'));
    return;
  }
  if (req.method === 'DELETE' && url.pathname === '/captured-data') {
    fs.writeFileSync(logFile, JSON.stringify({ captures: [] }, null, 2));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'success', message: 'Data cleared' }));
    return;
  }

  res.writeHead(404); res.end('Not Found');
});

server.listen(PORT, BIND, () => {
  console.log('Scenario 28 mock GOPROXY + collector');
  console.log('Listening on http://127.0.0.1:' + PORT);
});
