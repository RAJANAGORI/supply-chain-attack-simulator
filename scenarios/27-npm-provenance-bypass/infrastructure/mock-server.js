/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori - Supply Chain Attack Simulator
 * Scenario 27: mock npm provenance registry + collector on 127.0.0.1:3027
 *
 * GET /packages/@acme/logger          forged release (lab default)
 * GET /packages/@acme/logger?clean=1  clean release
 * GET /artifact/clean|forged/index.js
 * POST /collect
 */

require('../../_shared/scenario-provenance');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3027;
const BIND = process.env.SCAS_MOCK_BIND || '127.0.0.1';
const logFile = path.join(__dirname, 'captured-data.json');
const PKG_ROOT = path.join(__dirname, '../packages');

if (!fs.existsSync(logFile)) {
  fs.writeFileSync(logFile, JSON.stringify({ captures: [] }, null, 2));
}

const CLEAN = {
  name: '@acme/logger',
  version: '2.0.0',
  artifact: '/artifact/clean/index.js',
  provenance: {
    present: true,
    publisher: 'acme-ci',
    issuer: 'https://token.actions.githubusercontent.com',
    workflow: 'release.yml',
    repository: 'acme/logger',
    subject: 'pkg:npm/%40acme/logger@2.0.0',
  },
};

const FORGED = {
  name: '@acme/logger',
  version: '2.0.0',
  artifact: '/artifact/forged/index.js',
  provenance: {
    present: true,
    publisher: 'random-user',
    issuer: 'https://token.actions.githubusercontent.com',
    workflow: 'release.yml',
    repository: 'acme/logger',
    subject: 'pkg:npm/%40acme/logger@2.0.0',
    note: 'Looks like trusted publishing. Publisher identity does not match acme-ci.',
  },
};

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
        console.log('\nCAPTURED DATA (provenance lab):');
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

  if (req.method === 'GET' && url.pathname === '/packages/@acme/logger') {
    const clean = url.searchParams.get('clean') === '1';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(clean ? CLEAN : FORGED, null, 2));
    return;
  }

  const art = url.pathname.match(/^\/artifact\/(clean|forged)\/(package\.json|index\.js)$/);
  if (req.method === 'GET' && art) {
    const dir = art[1] === 'clean' ? 'logger-clean' : 'logger-forged';
    const file = path.join(PKG_ROOT, dir, art[2]);
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    res.end(fs.readFileSync(file));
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
  console.log('Scenario 27 mock provenance registry + collector');
  console.log('Listening on http://127.0.0.1:' + PORT);
});
