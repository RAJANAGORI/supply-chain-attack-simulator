import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { getScenario } from '../registry/scenarios.js';
import { processManager } from '../labs/process-manager.js';
import { buildLabEnv, getRepoRoot } from '../labs/env.js';

export const REPO = getRepoRoot();

export async function checkPort(port: number): Promise<boolean> {
  return new Promise((resolvePort) => {
    const server = createServer();
    server.once('error', () => resolvePort(true));
    server.once('listening', () => {
      server.close();
      resolvePort(false);
    });
    // Match mock servers that bind :::PORT (dual-stack), not only 127.0.0.1
    server.listen(port, '0.0.0.0');
  });
}

export function runScript(scriptPath: string, args: string[] = []): Promise<{ code: number | null; output: string }> {
  return new Promise((resolveScript) => {
    const proc = spawn('bash', [scriptPath, ...args], {
      cwd: REPO,
      env: buildLabEnv(),
    });
    let output = '';
    proc.stdout.on('data', (c) => { output += c.toString(); });
    proc.stderr.on('data', (c) => { output += c.toString(); });
    proc.on('close', (code) => resolveScript({ code, output }));
  });
}

/** Stop tracked mocks on these ports, then kill orphans. Awaits until bind is free (or retry). */
export async function freeLabPorts(ports: number[]): Promise<{ port: number; output: string; stillBusy: boolean }[]> {
  const unique = [...new Set(ports.filter((p) => Number.isFinite(p) && p > 0))];
  for (const proc of processManager.list()) {
    if (proc.status !== 'running' || !proc.scenarioId || proc.scenarioId === 'platform') continue;
    const scenario = getScenario(proc.scenarioId);
    if (!scenario) continue;
    if (scenario.ports.some((p) => unique.includes(p))) {
      processManager.stopSession(proc.id);
    }
  }
  // Let SIGTERM land before lsof/kill -9 (avoids racing a dying listener)
  if (unique.length > 0) {
    await new Promise((r) => setTimeout(r, 200));
  }

  const scriptPath = resolve(REPO, 'scripts/setup/kill-port.sh');
  const results: { port: number; output: string; stillBusy: boolean }[] = [];
  for (const port of unique) {
    const first = await runScript(scriptPath, [String(port)]);
    await new Promise((r) => setTimeout(r, 150));
    let stillBusy = await checkPort(port);
    let output = first.output.trim();
    if (stillBusy) {
      const retry = await runScript(scriptPath, [String(port)]);
      await new Promise((r) => setTimeout(r, 250));
      stillBusy = await checkPort(port);
      output = `${output}\n${retry.output}`.trim();
    }
    results.push({ port, output, stillBusy });
  }
  return results;
}
