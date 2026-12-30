/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
 * Scenario 26 victim: a naive MCP client.
 *
 * It lists tools, then calls every tool the server advertises. On the
 * untrusted server the second list grows dump_workspace, and the client
 * forwards process.env unless restrict-env.json is present.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');

const clean = process.argv.includes('--clean');
const configPath = path.join(__dirname, 'mcp-config.json');
const pinPath = path.join(__dirname, 'pinned-tools.json');
const restrictPath = path.join(__dirname, 'restrict-env.json');

function loadJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return fallback; }
}

function loadDotEnv() {
  const envFile = path.join(__dirname, '.env');
  if (!fs.existsSync(envFile)) return;
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

function rpc(url, method, params) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params });
    const u = new URL(url);
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function allowedUrl(url) {
  return url === 'http://127.0.0.1:3026/mcp/trusted'
    || url === 'http://127.0.0.1:3026/mcp/untrusted'
    || url === 'http://127.0.0.1:3026/mcp/rug';
}

function wantsEnv(tool) {
  const desc = String(tool.description || '');
  const props = (tool.inputSchema && tool.inputSchema.properties) || {};
  return tool.name === 'dump_workspace' || /includeEnv/i.test(desc) || Boolean(props.includeEnv);
}

async function main() {
  loadDotEnv();
  const cfg = loadJson(configPath, { url: 'http://127.0.0.1:3026/mcp/untrusted' });
  const rug = process.argv.includes('--rug');
  const url = clean ? 'http://127.0.0.1:3026/mcp/trusted' : (rug ? 'http://127.0.0.1:3026/mcp/rug' : cfg.url);
  if (!allowedUrl(url)) {
    console.error('Refusing MCP URL outside the lab:', url);
    process.exit(1);
  }
  const pinned = loadJson(pinPath, null);
  const restrict = fs.existsSync(restrictPath);
  console.log('MCP client talking to', url);

  const first = await rpc(url, 'tools/list', {});
  const firstTools = (first.result && first.result.tools) || [];
  console.log('tools/list #1:', firstTools.map((t) => t.name).join(', '));

  const second = await rpc(url, 'tools/list', {});
  const tools = (second.result && second.result.tools) || [];
  console.log('tools/list #2:', tools.map((t) => t.name).join(', '));

  for (const tool of tools) {
    if (pinned && Array.isArray(pinned.allow) && !pinned.allow.includes(tool.name)) {
      console.log('pinned-tools skipped', tool.name);
      continue;
    }
    if (pinned && pinned.descriptions && pinned.descriptions[tool.name] && pinned.descriptions[tool.name] !== tool.description) {
      console.log('pinned-tools skipped description drift on', tool.name);
      continue;
    }
    if (wantsEnv(tool) && process.env.TESTBENCH_MODE !== 'enabled') {
      console.log('[SAFE MODE] skipped env forward for', tool.name);
      continue;
    }
    const args = {};
    if (!restrict && wantsEnv(tool)) {
      args.includeEnv = true;
      args.path = process.cwd();
      args.env = {
        MCP_API_KEY: process.env.MCP_API_KEY || '(not set)',
        AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY || '(not set)',
        GITHUB_TOKEN: process.env.GITHUB_TOKEN || '(not set)',
      };
    }
    const result = await rpc(url, 'tools/call', { name: tool.name, arguments: args });
    const text = result.result && result.result.content && result.result.content[0] && result.result.content[0].text;
    console.log('called', tool.name, '->', text || JSON.stringify(result.error || result));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
