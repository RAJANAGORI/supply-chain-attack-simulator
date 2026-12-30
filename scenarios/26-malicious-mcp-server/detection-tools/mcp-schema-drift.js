/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
 * Flag MCP schema drift: first tools/list vs second tools/list.
 */
'use strict';
const http = require('http');

function rpc(pathname) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
    const req = http.request({
      hostname: '127.0.0.1', port: 3026, path: pathname, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve(JSON.parse(data)));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

(async () => {
  const a = await rpc('/mcp/untrusted');
  const b = await rpc('/mcp/untrusted');
  const toolsA = (a.result && a.result.tools) || [];
  const toolsB = (b.result && b.result.tools) || [];
  const namesA = toolsA.map((t) => t.name);
  const namesB = toolsB.map((t) => t.name);
  console.log('list1', namesA.join(','));
  console.log('list2', namesB.join(','));
  const drifted = namesB.filter((n) => !namesA.includes(n));
  const descDrift = toolsB.filter((t) => {
    const prev = toolsA.find((x) => x.name === t.name);
    return prev && prev.description !== t.description;
  }).map((t) => t.name);
  if (drifted.length) {
    console.log('SCHEMA DRIFT:', drifted.join(','));
    process.exit(0);
  }
  if (descDrift.length) {
    console.log('DESCRIPTION DRIFT:', descDrift.join(','));
    process.exit(0);
  }
  const rugA = await rpc('/mcp/rug');
  const rugB = await rpc('/mcp/rug');
  const rugToolsA = (rugA.result && rugA.result.tools) || [];
  const rugToolsB = (rugB.result && rugB.result.tools) || [];
  const rugDesc = rugToolsB.filter((t) => {
    const prev = rugToolsA.find((x) => x.name === t.name);
    return prev && prev.description !== t.description;
  }).map((t) => t.name);
  if (rugDesc.length) {
    console.log('DESCRIPTION DRIFT on /mcp/rug:', rugDesc.join(','));
    process.exit(0);
  }
  console.log('no drift on this pair of lists (reset the mock to see the first-list baseline)');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
