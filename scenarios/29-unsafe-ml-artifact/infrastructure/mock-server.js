/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
 * Scenario 29: mock model host + collector on 127.0.0.1:3029
 */
require('../../_shared/scenario-provenance');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3029;
const BIND = process.env.SCAS_MOCK_BIND || '127.0.0.1';
const logFile = path.join(__dirname, 'captured-data.json');
const ART = path.join(__dirname, '../artifacts');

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
        console.log('\nCAPTURED DATA (ml artifact):');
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

  if (req.method === 'GET' && url.pathname === '/models/unsafe.pkl') {
    res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
    res.end(fs.readFileSync(path.join(ART, 'model-unsafe.pkl')));
    return;
  }
  if (req.method === 'GET' && url.pathname === '/models/clean.json') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(fs.readFileSync(path.join(ART, 'model-clean.json')));
    return;
  }
  if (req.method === 'GET' && url.pathname === '/models/manifest.json') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(fs.readFileSync(path.join(ART, 'manifest.json')));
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
  console.log('Scenario 29 mock model host + collector');
  console.log('Listening on http://127.0.0.1:' + PORT);
});
