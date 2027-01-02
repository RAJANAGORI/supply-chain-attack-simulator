/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori — Supply Chain Attack Simulator
 * Mock Attacker Server (Scenario 17)
 * Receives and logs exfiltrated data from multi-stage attack chain attacks.
 */

require('../../_shared/scenario-provenance');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3017;
const BIND = process.env.SCAS_MOCK_BIND || '127.0.0.1';
const logFile = path.join(__dirname, 'captured-data.json');

if (!fs.existsSync(logFile)) {
  fs.writeFileSync(logFile, JSON.stringify({ captures: [] }, null, 2));
}

function loadCaptures() {
  const raw = JSON.parse(fs.readFileSync(logFile, 'utf8'));
  if (Array.isArray(raw)) return { captures: raw };
  if (raw && Array.isArray(raw.captures)) return raw;
  return { captures: [] };
}

function saveCaptures(captures) {
  fs.writeFileSync(logFile, JSON.stringify(captures, null, 2));
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/collect') {
    let body = '';
    req.on('data', (chunk) => (body += chunk.toString()));
    req.on('end', () => {
      try {
        const data = JSON.parse(body || '{}');
        const captures = loadCaptures();
        const captureEntry = {
          timestamp: new Date().toISOString(),
          data
        };
        captures.captures.push(captureEntry);
        saveCaptures(captures);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'success', message: 'Data received' }));
        try {
          require('../../../detection-tools/es/forward-capture')
            .forwardCaptureIfEnabled(__dirname, captureEntry)
            .catch(() => {});
        } catch (_) {
          /* optional ES forwarding; capture already persisted */
        }
      } catch (e) {
        console.error('Error processing capture:', e.message);
        res.writeHead(400);
        res.end('Bad Request');
      }
    });
    return;
  }

  if (req.method === 'GET' && req.url === '/captured-data') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(loadCaptures(), null, 2));
    return;
  }

  if (req.method === 'DELETE' && req.url === '/captured-data') {
    saveCaptures({ captures: [] });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'success', message: 'Data cleared' }));
    return;
  }

  res.writeHead(404);
  res.end('Not Found');
});

server.listen(PORT, BIND, () => {
  console.log('🎭 Mock Attacker Server Started (Scenario 17)');
  console.log(`Listening on http://localhost:${PORT}`);
  console.log('Endpoints: POST /collect, GET/DELETE /captured-data');
});
