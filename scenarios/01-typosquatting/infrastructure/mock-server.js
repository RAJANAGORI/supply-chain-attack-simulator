/**
 * Mock Attacker Server
 * Receives and logs exfiltrated data from malicious packages
 */

require('../../_shared/scenario-provenance');

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const BIND = process.env.SCAS_MOCK_BIND || '127.0.0.1';
const logFile = path.join(__dirname, 'captured-data.json');

// Initialize log file
if (!fs.existsSync(logFile)) {
    fs.writeFileSync(logFile, JSON.stringify({ captures: [] }, null, 2));
}

const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/collect') {
        let body = '';
        
        req.on('data', chunk => {
            body += chunk.toString();
        });
        
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                
                // Log to console
                console.log('\n🎯 CAPTURED DATA:');
                console.log(JSON.stringify(data, null, 2));
                console.log('─'.repeat(50));
                
                // Save to file
                const captures = JSON.parse(fs.readFileSync(logFile, 'utf8'));
                const captureEntry = {
                    timestamp: new Date().toISOString(),
                    data: data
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
    } else if (req.method === 'GET' && req.url === '/posts/1') {
        // Local stand-in for the victim app's "normal" HTTP GET. Keeps lab 01 offline.
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 1, title: 'scas lab post', body: 'localhost fixture' }));
    } else if (req.method === 'GET' && req.url === '/captured-data') {
        // Endpoint to view captured data
        const captures = fs.readFileSync(logFile, 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(captures);
    } else if (req.method === 'DELETE' && req.url === '/captured-data') {
        // Endpoint to clear captured data
        fs.writeFileSync(logFile, JSON.stringify({ captures: [] }, null, 2));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'success', message: 'Data cleared' }));
    } else {
        res.writeHead(404);
        res.end('Not Found');
    }
});

server.listen(PORT, BIND, () => {
    console.log('🎭 Mock Attacker Server Started');
    console.log('─'.repeat(50));
    console.log(`Listening on http://${BIND}:${PORT}`);
    console.log('');
    console.log('Endpoints:');
    console.log(`  POST   /collect        - Receive exfiltrated data`);
    console.log(`  GET    /posts/1        - Local victim fixture`);
    console.log(`  GET    /captured-data  - View captured data`);
    console.log(`  DELETE /captured-data  - Clear captured data`);
    console.log('─'.repeat(50));
    console.log('Waiting for data...\n');
});
