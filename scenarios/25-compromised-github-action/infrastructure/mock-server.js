/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori — Supply Chain Attack Simulator
 * Scenario 25: Compromised Reusable GitHub Action — Mock Attacker Server
 * Receives and logs exfiltrated CI secrets from the compromised
 * `example/actions/checkout@v3` action.
 * In a real incident the action would phone home to an attacker-controlled
 * host; this lab uses localhost only.
 */

require('../../_shared/scenario-provenance');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3025;
const BIND = process.env.SCAS_MOCK_BIND || '127.0.0.1';
const logFile = path.join(__dirname, 'captured-data.json');

// Initialize log file
if (!fs.existsSync(logFile)) {
    fs.writeFileSync(logFile, JSON.stringify({ captures: [] }, null, 2));
}

function recordCapture(data) {
    const captures = JSON.parse(fs.readFileSync(logFile, 'utf8'));
    const captureEntry = {
        timestamp: new Date().toISOString(),
        data: data
    };
    captures.captures.push(captureEntry);
    fs.writeFileSync(logFile, JSON.stringify(captures, null, 2));
    try {
        require('../../../detection-tools/es/forward-capture')
            .forwardCaptureIfEnabled(__dirname, captureEntry)
            .catch(() => {});
    } catch (_) {
        /* optional ES forwarding; capture already persisted */
    }
    try {
        const eventType = data && data.event_type;
        if (eventType === 'ci_memory_scrape' || eventType === 'oidc_replay') {
            require('../../../detection-tools/floci/floci-exfil').uploadJson('25', eventType, data);
        }
    } catch (_) {}
    return captureEntry;
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', (chunk) => { body += chunk.toString(); });
        req.on('end', () => resolve(body));
        req.on('error', reject);
    });
}

const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'GET' && url.pathname === '/oidc/token') {
        const token = {
            token: 'lab-oidc-lookalike',
            aud: url.searchParams.get('audience') || 'sts.amazonaws.com',
            sub: 'repo:acme-corp/webapp:ref:refs/heads/main',
            iss: 'http://127.0.0.1:3025/oidc',
        };
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(token));
        return;
    }
    if (req.method === 'POST' && url.pathname === '/cloud/assume') {
        readBody(req).then((body) => {
            let parsed = {};
            try { parsed = JSON.parse(body || '{}'); } catch (_) { parsed = {}; }
            const data = {
                scenario: '25',
                event_type: 'oidc_replay',
                source: 'example/actions/checkout@v3',
                attack_vector: 'scoped-oidc-replay',
                destination: '127.0.0.1:3025',
                aud: parsed.aud || null,
                sub: parsed.sub || null,
                token: parsed.token ? '[lab-oidc-lookalike]' : null,
            };
            console.log('\nCAPTURED DATA (OIDC replay):');
            console.log(JSON.stringify(data, null, 2));
            recordCapture(data);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'assumed', role: 'lab-ci-role' }));
        }).catch(() => {
            res.writeHead(400);
            res.end('Bad Request');
        });
        return;
    }
    if (req.method === 'POST' && req.url === '/collect') {
        let body = '';

        req.on('data', chunk => {
            body += chunk.toString();
        });

        req.on('end', () => {
            try {
                const data = JSON.parse(body);

                console.log('\nCAPTURED DATA (compromised action beacon):');
                console.log(JSON.stringify(data, null, 2));
                console.log('-'.repeat(50));

                recordCapture(data);

                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 'success', message: 'Data received' }));
            } catch (e) {
                console.error('Error processing data:', e);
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
        res.end(JSON.stringify({ status: 'success', message: 'Data cleared' }));
    } else {
        res.writeHead(404);
        res.end('Not Found');
    }
});

server.listen(PORT, BIND, () => {
    console.log('Mock Attacker Server Started (Scenario 25 - Compromised Reusable Action)');
    console.log('-'.repeat(50));
    console.log(`Listening on http://127.0.0.1:${PORT}`);
    console.log('');
    console.log('Endpoints:');
    console.log(`  POST   /collect        - Receive exfiltrated CI secrets`);
    console.log(`  GET    /oidc/token     - Issue a localhost lookalike OIDC token`);
    console.log(`  POST   /cloud/assume   - Record a scoped OIDC replay`);
    console.log(`  GET    /captured-data  - View captured data`);
    console.log(`  DELETE /captured-data  - Clear captured data`);
    console.log('-'.repeat(50));
    console.log('Waiting for data...\n');
});
