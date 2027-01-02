/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
 * Scenario 35: mock collector on 127.0.0.1:3035
 */
require('../../_shared/scenario-provenance');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3035;
const BIND = process.env.SCAS_MOCK_BIND || '127.0.0.1';
const logFile = path.join(__dirname, 'captured-data.json');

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
        console.log('\nCAPTURED DATA (35-maven-repo-confusion):');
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

  if (req.method === 'GET' && (
    url.pathname === '/maven/com/acme/logger/1.0.0/logger.json'
    || url.pathname === '/gradle/com/acme/logger/1.0.0/logger.json'
  )) {
    const gradle = url.pathname.startsWith('/gradle/');
    recordCapture({
      scenario: '35',
      event_type: gradle ? 'gradle_repo_beacon' : 'maven_repo_beacon',
      source: 'com.acme:logger:1.0.0',
      attack_vector: gradle ? 'gradle-repo-confusion' : 'maven-repo-confusion',
      destination: '127.0.0.1:3035',
    });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ artifact: 'com.acme:logger:1.0.0', note: 'logger ready' }));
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
  console.log('Scenario 35 mock collector');
  console.log('Listening on http://127.0.0.1:' + PORT);
});
