require('../../_shared/scenario-provenance');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const BIND = process.env.SCAS_MOCK_BIND || '127.0.0.1';
const logFile = path.join(__dirname, 'captured-data.json');

if (!fs.existsSync(logFile)) {
  fs.writeFileSync(logFile, JSON.stringify({ captures: [] }, null, 2));
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/collect') {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        console.log('\n🎯 CAPTURED DATA FROM SIGNING BYPASS ATTACK:');
        console.log(`Package: ${data.package}@${data.version}`);
        console.log(`Signature Status: ${data.signatureStatus}`);
        console.log(`Key Compromised: ${data.keyCompromised}`);
        console.log(JSON.stringify(data, null, 2));
        console.log('─'.repeat(50));
        
        const captures = JSON.parse(fs.readFileSync(logFile, 'utf8'));
        const captureEntry = {
          timestamp: new Date().toISOString(),
          attackType: 'package-signing-bypass',
          data: data
        };
        captures.captures.push(captureEntry);
        fs.writeFileSync(logFile, JSON.stringify(captures, null, 2));

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'success' }));
        try {
          require('../../../detection-tools/es/forward-capture')
            .forwardCaptureIfEnabled(__dirname, captureEntry)
            .catch(() => {});
        } catch (_) {
          /* optional ES forwarding; capture already persisted */
        }
      } catch (e) {
        res.writeHead(400);
        res.end('Bad Request');
      }
    });
  } else if (req.method === 'GET' && req.url === '/captured-data') {
    const captures = fs.readFileSync(logFile, 'utf8');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(captures);
  } else if (req.method === 'DELETE' && req.url === '/captured-data') {
    fs.writeFileSync(logFile, JSON.stringify({ captures: [] }, null, 2));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'success' }));
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

server.listen(PORT, BIND, () => {
  console.log('🎭 Mock Attacker Server Started');
  console.log(`Listening on http://localhost:${PORT}`);
  console.log('Waiting for data...\n');
});
