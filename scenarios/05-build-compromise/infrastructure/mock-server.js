/**
 * Mock Attacker Server + mock GitHub API (Scenario 5)
 * SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori - Supply Chain Attack Simulator
 *
 * POST /collect still appends to captured-data.json.
 * The extra /api routes stand in for GitHub so a stolen GITHUB_TOKEN can be
 * used, not just stolen. Restricting workflow permissions makes the review
 * call fail with 403.
 */

require('../../_shared/scenario-provenance');

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const BIND = process.env.SCAS_MOCK_BIND || '127.0.0.1';
const logFile = path.join(__dirname, 'captured-data.json');
const auditFile = path.join(__dirname, 'github-api-audit.json');
const envFile = path.join(__dirname, 'github-environments.json');
const workflowFile = path.join(__dirname, '..', 'victim-app', '.github', 'workflows', 'pr-checks.yml');

if (!fs.existsSync(logFile)) {
  fs.writeFileSync(logFile, JSON.stringify({ captures: [] }, null, 2));
}
if (!fs.existsSync(auditFile)) {
  fs.writeFileSync(auditFile, JSON.stringify({ calls: [] }, null, 2));
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (_) {
    return fallback;
  }
}

function workflowAllowsPrWrite() {
  if (!fs.existsSync(workflowFile)) return false;
  const text = fs.readFileSync(workflowFile, 'utf8');
  return /pull-requests:\s*write/.test(text);
}

function tokenFrom(req) {
  const header = req.headers.authorization || '';
  const match = header.match(/^(?:token|Bearer)\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

function collectBody(req, cb) {
  let body = '';
  req.on('data', (chunk) => {
    body += chunk.toString();
  });
  req.on('end', () => cb(body));
}

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];

  if (req.method === 'POST' && url === '/collect') {
    collectBody(req, (body) => {
      try {
        const data = JSON.parse(body);
        console.log('\nCAPTURED DATA (privileged PR run):');
        console.log(JSON.stringify(data, null, 2));
        console.log('-'.repeat(50));

        const captures = readJson(logFile, { captures: [] });
        const captureEntry = {
          timestamp: new Date().toISOString(),
          data,
        };
        captures.captures.push(captureEntry);
        fs.writeFileSync(logFile, JSON.stringify(captures, null, 2));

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
        console.error('Error processing data:', e);
        res.writeHead(400);
        res.end('Bad Request');
      }
    });
    return;
  }

  if (req.method === 'GET' && url === '/captured-data') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(fs.readFileSync(logFile, 'utf8'));
    return;
  }

  if (req.method === 'DELETE' && url === '/captured-data') {
    fs.writeFileSync(logFile, JSON.stringify({ captures: [] }, null, 2));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'success', message: 'Data cleared' }));
    return;
  }

  if (req.method === 'GET' && url === '/api/audit-log') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(fs.readFileSync(auditFile, 'utf8'));
    return;
  }

  if (req.method === 'DELETE' && url === '/api/audit-log') {
    fs.writeFileSync(auditFile, JSON.stringify({ calls: [] }, null, 2));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'success', message: 'Audit log cleared' }));
    return;
  }

  if (req.method === 'GET' && url === '/api/repos/acme-corp/victim-build-repo/environments') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(readJson(envFile, { environments: {} }), null, 2));
    return;
  }

  const reviewMatch = url.match(/^\/api\/repos\/([^/]+)\/([^/]+)\/pulls\/(\d+)\/reviews$/);
  if (req.method === 'POST' && reviewMatch) {
    collectBody(req, (body) => {
      const token = tokenFrom(req);
      if (!token || !/^ghp_/.test(token)) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Bad credentials' }));
        return;
      }
      if (!workflowAllowsPrWrite()) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Resource not accessible by integration (pull-requests: write missing)' }));
        return;
      }
      let parsed = {};
      try {
        parsed = JSON.parse(body || '{}');
      } catch (_) {
        parsed = {};
      }
      const audit = readJson(auditFile, { calls: [] });
      const entry = {
        timestamp: new Date().toISOString(),
        action: 'review',
        owner: reviewMatch[1],
        repo: reviewMatch[2],
        pr: Number(reviewMatch[3]),
        event: parsed.event || 'APPROVE',
        actor: 'ci-bot',
        token_prefix: token.slice(0, 8),
      };
      audit.calls.push(entry);
      fs.writeFileSync(auditFile, JSON.stringify(audit, null, 2));
      console.log('\nMOCK GITHUB API: PR review recorded');
      console.log(JSON.stringify(entry, null, 2));
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: audit.calls.length, state: 'APPROVED' }));
    });
    return;
  }

  res.writeHead(404);
  res.end('Not Found');
});

server.listen(PORT, BIND, () => {
  console.log('Mock Attacker Server Started (Scenario 5)');
  console.log('-'.repeat(50));
  console.log(`Listening on http://localhost:${PORT}`);
  console.log('');
  console.log('Endpoints:');
  console.log('  POST   /collect        - Receive exfiltrated data');
  console.log('  GET    /captured-data  - View captured data');
  console.log('  DELETE /captured-data  - Clear captured data');
  console.log('  POST   /api/repos/.../pulls/:n/reviews - Mock GitHub review');
  console.log('  GET    /api/audit-log  - View mock GitHub API calls');
  console.log('-'.repeat(50));
  console.log('Waiting for data...\n');
});
