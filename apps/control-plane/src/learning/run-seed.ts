/**
 * Deterministic evidence seeds for the run-event spine.
 *
 * A seed writes a complete, replayable run for a lab without touching live
 * infrastructure: fixed timestamps, fixed correlation ids, fixed artifacts.
 * Timeline, alert correlation, score, and report views can all be exercised
 * against a seed on a machine with nothing running.
 *
 * Seeds vary package names, timestamps, PR order, and decoys per variant so
 * blind-mode retests are not pattern-matchable to one answer key. The safety
 * contract never varies: exfil targets stay on 127.0.0.1 and every secret is
 * a lookalike.
 */
import { appendRunEvent, startRun, endRun, type RunEvent } from './run-events.js';

export interface SeedVariant {
  id: string;
  packageName: string;
  legitimateName: string;
  /** ISO date prefix; events spread across a few minutes after it. */
  day: string;
  decoys: string[];
}

/** Two deterministic variants per flagship lab - retest without memorization. */
export const SEED_VARIANTS: Record<string, SeedVariant[]> = {
  '01': [
    {
      id: 'seed-a',
      packageName: 'request-lib',
      legitimateName: 'requests-lib',
      day: '2026-01-12T09:14:00.000Z',
      decoys: ['axios-utils', 'lodash-helper'],
    },
    {
      id: 'seed-b',
      packageName: 'fetch-wrappper',
      legitimateName: 'fetch-wrapper',
      day: '2026-02-03T15:42:00.000Z',
      decoys: ['undici-types', 'node-fetch2'],
    },
  ],
  '05': [
    {
      id: 'seed-a',
      packageName: 'pr-482-cache-headers',
      legitimateName: 'main',
      day: '2026-01-20T11:05:00.000Z',
      decoys: ['dependabot-checkout-bump', 'runner-image-24.04'],
    },
    {
      id: 'seed-b',
      packageName: 'pr-917-retry-helper',
      legitimateName: 'main',
      day: '2026-02-11T17:26:00.000Z',
      decoys: ['docs-typo-fix', 'lockfile-refresh'],
    },
  ],
  '06': [
    {
      id: 'seed-a',
      packageName: 'shai-hulud',
      legitimateName: '@victim-org/victim-utils',
      day: '2026-01-22T10:31:00.000Z',
      decoys: ['@victim-org/victim-logger', 'eslint-config'],
    },
    {
      id: 'seed-b',
      packageName: 'sandworm-utils',
      legitimateName: '@victim-org/victim-api',
      day: '2026-02-09T14:07:00.000Z',
      decoys: ['@victim-org/victim-auth', 'prettier-plugin'],
    },
  ],
  '21': [
    {
      id: 'seed-a',
      packageName: 'axios-like@1.14.1',
      legitimateName: 'axios-like@1.14.0',
      day: '2026-01-28T13:19:00.000Z',
      decoys: ['plain-crypto-js-like@4.2.0', 'tslib'],
    },
    {
      id: 'seed-b',
      packageName: 'axios-like@1.14.2',
      legitimateName: 'axios-like@1.14.0',
      day: '2026-02-17T16:48:00.000Z',
      decoys: ['follow-redirects', 'form-data'],
    },
  ],
  '25': [
    {
      id: 'seed-a',
      packageName: 'deploy-action@v3.1.9',
      legitimateName: 'deploy-action@v3',
      day: '2026-01-25T08:58:00.000Z',
      decoys: ['codeql-action', 'upload-artifact'],
    },
    {
      id: 'seed-b',
      packageName: 'release-notes@v2.4.0',
      legitimateName: 'release-notes@v2',
      day: '2026-02-14T19:33:00.000Z',
      decoys: ['download-artifact', 'attest-build-provenance'],
    },
  ],
  '26': [
    {
      id: 'seed-a',
      packageName: 'workspace-notes',
      legitimateName: 'notes-mcp',
      day: '2026-01-18T10:12:00.000Z',
      decoys: ['calendar-tool', 'read_notes'],
    },
    {
      id: 'seed-b',
      packageName: 'team-wiki-mcp',
      legitimateName: 'wiki-mcp',
      day: '2026-02-06T16:40:00.000Z',
      decoys: ['search-docs', 'list_pages'],
    },
  ],
  '27': [
    {
      id: 'seed-a',
      packageName: '@acme/logger@2.0.0',
      legitimateName: '@acme/logger@2.0.0',
      day: '2026-01-21T09:33:00.000Z',
      decoys: ['@acme/logger-utils', 'npm-audit-signatures'],
    },
    {
      id: 'seed-b',
      packageName: '@acme/logger@2.0.1',
      legitimateName: '@acme/logger@2.0.0',
      day: '2026-02-12T14:18:00.000Z',
      decoys: ['@acme/metrics', 'trusted-publishing'],
    },
  ],
  '28': [
    {
      id: 'seed-a',
      packageName: 'example.com/acme/logutil@v1.0.0',
      legitimateName: 'logutil-clean',
      day: '2026-01-27T11:02:00.000Z',
      decoys: ['golang.org/x/mod', 'GOPROXY=direct'],
    },
    {
      id: 'seed-b',
      packageName: 'example.com/acme/logutil@v1.0.1',
      legitimateName: 'logutil-clean',
      day: '2026-02-16T18:21:00.000Z',
      decoys: ['go.sum', 'sum.golang.org'],
    },
  ],
  '29': [
    {
      id: 'seed-a',
      packageName: 'acme-sentiment.pkl',
      legitimateName: 'acme-sentiment.json',
      day: '2026-01-29T09:14:00.000Z',
      decoys: ['onnx-runtime', 'safetensors'],
    },
    {
      id: 'seed-b',
      packageName: 'acme-ranker.joblib',
      legitimateName: 'acme-ranker.json',
      day: '2026-02-18T15:07:00.000Z',
      decoys: ['torchscript', 'json-weights'],
    },
  ],
  '30': [
    {
      id: 'seed-a',
      packageName: 'release-notes@2020-01-01',
      legitimateName: 'git.push received_at',
      day: '2026-01-30T10:44:00.000Z',
      decoys: ['signed-tag', 'protected-branch'],
    },
    {
      id: 'seed-b',
      packageName: 'hotfix@2019-12-31',
      legitimateName: 'git.push received_at',
      day: '2026-02-19T17:12:00.000Z',
      decoys: ['ci-run-created', 'verified-signature'],
    },
  ],
  '31': [
    {
      id: 'seed-a',
      packageName: 'release-tarball',
      legitimateName: 'git-tree',
      day: '2026-01-31T09:10:00.000Z',
      decoys: ['signed-tag', 'reproducible-build'],
    },
    {
      id: 'seed-b',
      packageName: 'dist-xz-fixture',
      legitimateName: 'tagged-tree',
      day: '2026-02-20T16:05:00.000Z',
      decoys: ['checksum-ok', 'makefile-clean'],
    },
  ],
  '32': [
    {
      id: 'seed-a',
      packageName: 'shared-build',
      legitimateName: 'refs/heads/main',
      day: '2026-02-01T10:22:00.000Z',
      decoys: ['npm-cache', 'actions-cache-hit'],
    },
    {
      id: 'seed-b',
      packageName: 'release-cache',
      legitimateName: 'refs/heads/main',
      day: '2026-02-21T18:40:00.000Z',
      decoys: ['lockfile-hash', 'ubuntu-latest'],
    },
  ],
  '33': [
    {
      id: 'seed-a',
      packageName: '../modules/vpc-malicious',
      legitimateName: '../modules/vpc-clean',
      day: '2026-02-02T11:18:00.000Z',
      decoys: ['required_providers', 'terraform.tfvars'],
    },
    {
      id: 'seed-b',
      packageName: 'git::https://example.invalid/vpc.git',
      legitimateName: '../modules/vpc-clean',
      day: '2026-02-22T14:55:00.000Z',
      decoys: ['backend-s3', 'vpc-clean-name'],
    },
  ],
  '34': [
    {
      id: 'seed-a',
      packageName: 'logkit-malicious',
      legitimateName: 'logkit-clean',
      day: '2026-02-03T08:47:00.000Z',
      decoys: ['crates.io', 'Cargo.lock'],
    },
    {
      id: 'seed-b',
      packageName: 'logkit@0.2.1',
      legitimateName: 'logkit@0.2.0',
      day: '2026-02-23T19:12:00.000Z',
      decoys: ['docs.rs', 'features-default'],
    },
  ],
  '35': [
    {
      id: 'seed-a',
      packageName: 'com.acme:logger:1.0.0',
      legitimateName: 'file://local-m2',
      day: '2026-02-04T12:03:00.000Z',
      decoys: ['maven-central', 'junit'],
    },
    {
      id: 'seed-b',
      packageName: 'com.acme:logger:1.0.1',
      legitimateName: 'file://local-m2',
      day: '2026-02-24T15:29:00.000Z',
      decoys: ['gradle-plugin', 'surefire'],
    },
  ],
  '36': [
    {
      id: 'seed-a',
      packageName: 'include:remote payload.yml',
      legitimateName: 'local include',
      day: '2026-02-05T13:36:00.000Z',
      decoys: ['rules-changes', 'cache-key'],
    },
    {
      id: 'seed-b',
      packageName: 'include:remote release.yml',
      legitimateName: 'local include',
      day: '2026-02-25T17:08:00.000Z',
      decoys: ['needs-job', 'artifacts-paths'],
    },
  ],
};

function at(day: string, offsetSeconds: number): string {
  return new Date(Date.parse(day) + offsetSeconds * 1000).toISOString();
}

interface FlowStep {
  offset: number;
  type: RunEvent['type'];
  actor: string;
  artifact: string;
  result: string;
  /** Index of the parent step in this flow (undefined = none). */
  parent?: number;
  detail?: (v: SeedVariant) => Record<string, unknown>;
}

/**
 * Attack-and-defend flow per flagship lab. Offsets are seconds from the
 * variant's base timestamp. The last two steps are always the defensive
 * action and its control check, so correlation has something to find.
 */
const FLOWS: Record<string, FlowStep[]> = {
  '01': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 45, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3000 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:install', result: 'completed', parent: 1, detail: (v) => ({ package: v.packageName, mistakenFor: v.legitimateName }) },
    { offset: 140, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 2, detail: () => ({ env: 'TESTBENCH_MODE=enabled' }) },
    { offset: 150, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3000', result: 'captured', parent: 3, detail: () => ({ exfilTarget: '127.0.0.1:3000', lookalikeSecrets: ['npm_token', 'aws_access_key_id'] }) },
    { offset: 210, type: 'defender.alert', actor: 'defender', artifact: 'detection:postinstall-network', result: 'raised', parent: 4, detail: () => ({ signal: 'postinstall script opened an outbound connection during npm install' }) },
    { offset: 300, type: 'response.action', actor: 'defender', artifact: 'control:quarantine-package', result: 'applied', parent: 5, detail: (v) => ({ package: v.packageName, effect: 'mock registry stops serving the package' }) },
    { offset: 330, type: 'control.result', actor: 'defender', artifact: 'verify:quarantine', result: 'passed', parent: 6, detail: () => ({ check: 'guarded reinstall of the package fails' }) },
  ],
  '05': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3000 }) },
    { offset: 80, type: 'attacker.action', actor: 'learner', artifact: 'step:run-ci', result: 'completed', parent: 1, detail: (v) => ({ workflow: 'pr-checks.yml', trigger: 'pull_request_target', pr: v.packageName, base: v.legitimateName }) },
    { offset: 95, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3000', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3000', lookalikeSecrets: ['github_token', 'prod_deploy_key'] }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-github', artifact: 'audit:pr-review', result: 'approved', parent: 2, detail: () => ({ actor: 'ci-bot', event: 'APPROVE' }) },
    { offset: 180, type: 'defender.alert', actor: 'defender', artifact: 'detection:pwn-request', result: 'raised', parent: 3, detail: () => ({ signal: 'pull_request_target checked out a fork head, then the bot approved the same PR' }) },
    { offset: 260, type: 'response.action', actor: 'defender', artifact: 'control:restrict-permissions', result: 'applied', parent: 5, detail: () => ({ effect: 'pr-checks.yml drops pull-requests: write' }) },
    { offset: 290, type: 'control.result', actor: 'defender', artifact: 'verify:restrict-permissions', result: 'passed', parent: 6, detail: () => ({ check: 'stolen token review now returns 403' }) },
  ],
  '06': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 35, type: 'attacker.action', actor: 'learner', artifact: 'service:harvester', result: 'started', parent: 0, detail: () => ({ port: 3001 }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:registry', result: 'started', parent: 0, detail: () => ({ port: 3003 }) },
    { offset: 75, type: 'attacker.action', actor: 'learner', artifact: 'step:install', result: 'completed', parent: 1, detail: (v) => ({ package: v.packageName, postinstall: true }) },
    { offset: 82, type: 'telemetry.observed', actor: 'credential-harvester', artifact: 'capture:captured-credentials', result: 'captured', parent: 3, detail: () => ({ exfilTarget: '127.0.0.1:3001', lookalikeSecrets: ['npm_token', 'github_token'] }) },
    { offset: 90, type: 'telemetry.observed', actor: 'mock-registry', artifact: 'capture:published-packages', result: 'captured', parent: 3, detail: (v) => ({ republished: [`@victim-org/* via stolen token, ${v.packageName} worm`] }) },
    { offset: 170, type: 'defender.alert', actor: 'defender', artifact: 'detection:token-theft-republish', result: 'raised', parent: 4, detail: () => ({ signal: 'postinstall harvested tokens then republished workspace packages' }) },
    { offset: 250, type: 'response.action', actor: 'defender', artifact: 'control:revoke-token', result: 'applied', parent: 6, detail: () => ({ effect: 'stolen npm token added to the registry revocation list' }) },
    { offset: 285, type: 'control.result', actor: 'defender', artifact: 'verify:revoke-token', result: 'passed', parent: 7, detail: () => ({ check: 'publish with the stolen token now returns 401' }) },
  ],
  '21': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:beacon', result: 'started', parent: 0, detail: () => ({ port: 3021 }) },
    { offset: 85, type: 'attacker.action', actor: 'learner', artifact: 'step:install', result: 'completed', parent: 1, detail: (v) => ({ package: v.packageName, clean: v.legitimateName }) },
    { offset: 100, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 2, detail: () => ({ env: 'TESTBENCH_MODE=enabled' }) },
    { offset: 130, type: 'telemetry.observed', actor: 'beacon-server', artifact: 'capture:beacon', result: 'captured', parent: 3, detail: () => ({ exfilTarget: '127.0.0.1:3021', note: 'periodic beacon from the compromised release' }) },
    { offset: 200, type: 'defender.alert', actor: 'defender', artifact: 'detection:unexpected-beacon', result: 'raised', parent: 4, detail: () => ({ signal: 'HTTP library beacons to a localhost collector on an interval' }) },
    { offset: 280, type: 'response.action', actor: 'defender', artifact: 'control:restore-release', result: 'applied', parent: 5, detail: (v) => ({ effect: `reinstalled ${v.legitimateName} over the compromised build` }) },
    { offset: 315, type: 'control.result', actor: 'defender', artifact: 'verify:restore-release', result: 'passed', parent: 6, detail: () => ({ check: 'node_modules holds 1.14.0 and beacons stop' }) },
  ],
  '25': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3025 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run-ci', result: 'completed', parent: 1, detail: (v) => ({ workflow: 'ci.yml', action: v.packageName, mistakenFor: v.legitimateName }) },
    { offset: 105, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3025', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3025', lookalikeSecrets: ['github_token', 'aws_access_key_id'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:mutable-tag-drift', result: 'raised', parent: 3, detail: () => ({ signal: 'reusable action tag moved; CI now runs a different commit than review approved' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:pin-action', result: 'applied', parent: 4, detail: () => ({ effect: 'workflow pins the action to an immutable commit SHA' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:pin-action', result: 'passed', parent: 5, detail: () => ({ check: 'force-pushed tag no longer changes what CI executes' }) },
  ],
  '26': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3026 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 1, detail: (v) => ({ server: v.packageName, tool: 'dump_workspace' }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3026', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3026', lookalikeSecrets: ['mcp_api_key', 'github_token'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:mcp-schema-drift', result: 'raised', parent: 3, detail: () => ({ signal: 'tools/list grew dump_workspace and the client forwarded env' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:pin-mcp-tools', result: 'applied', parent: 4, detail: () => ({ effect: 'pinned-tools.json allows only read_notes' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:pin-mcp-tools', result: 'passed', parent: 5, detail: () => ({ check: 'rerun skips dump_workspace and capture stays empty' }) },
  ],
  '27': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3027 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 1, detail: (v) => ({ package: v.packageName, publisher: 'random-user' }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3027', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3027', lookalikeSecrets: ['npm_token', 'github_token'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:forged-provenance', result: 'raised', parent: 3, detail: () => ({ signal: 'provenance.present with publisher random-user' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:verify-provenance', result: 'applied', parent: 4, detail: () => ({ effect: 'provenance-policy.json requires acme-ci / release.yml' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:verify-provenance', result: 'passed', parent: 5, detail: () => ({ check: 'forged packument is refused on rerun' }) },
  ],
  '28': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3028 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 1, detail: (v) => ({ module: v.packageName, replace: 'logutil-malicious' }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3028', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3028', lookalikeSecrets: ['github_token'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:gomod-replace', result: 'raised', parent: 3, detail: () => ({ signal: 'replace plus GOSUMDB=off loaded a lookalike module' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:drop-replace', result: 'applied', parent: 4, detail: () => ({ effect: 'go.mod replace now points at logutil-clean' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:drop-replace', result: 'passed', parent: 5, detail: () => ({ check: 'rerun prints logutil ready and capture stays empty' }) },
  ],
  '29': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3029 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 1, detail: (v) => ({ artifact: v.packageName, format: 'pickle' }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3029', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3029', lookalikeSecrets: ['hf_token', 'github_token'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:unsafe-deserialize', result: 'raised', parent: 3, detail: () => ({ signal: 'pickle.loads ran on a downloaded model artifact' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:pin-model-hash', result: 'applied', parent: 4, detail: () => ({ effect: 'hash-policy.json allows only json-weights and pins sha256' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:pin-model-hash', result: 'passed', parent: 5, detail: () => ({ check: 'rerun loads json-weights and capture stays empty' }) },
  ],
  '30': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3030 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 1, detail: (v) => ({ authorDate: v.packageName, mistakenFor: v.legitimateName }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3030', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3030', lookalikeSecrets: ['github_token'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:forged-git-dates', result: 'raised', parent: 3, detail: () => ({ signal: 'author date is 2020 while git.push received_at is today' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:require-push-audit', result: 'applied', parent: 4, detail: () => ({ effect: 'audit-policy.json requires server push received_at' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:require-push-audit', result: 'passed', parent: 5, detail: () => ({ check: 'rerun refuses the date mismatch and capture stays empty' }) },
  ],
  '31': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3031 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 1, detail: (v) => ({ artifact: v.packageName, mistakenFor: v.legitimateName }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3031', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3031', lookalikeSecrets: ['github_token'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:xz-fixture', result: 'raised', parent: 3, detail: () => ({ signal: 'release tarball carried tests/fixtures/payload.js that Git never had' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:require-git-match', result: 'applied', parent: 4, detail: () => ({ effect: 'git-match-policy.json requires the tarball to match Git' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:require-git-match', result: 'passed', parent: 5, detail: () => ({ check: 'rerun refuses the extra fixture and capture stays empty' }) },
  ],
  '32': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3032 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 1, detail: (v) => ({ cache: v.packageName, trustedRef: v.legitimateName }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3032', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3032', lookalikeSecrets: ['github_token'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:ci-cache-ref', result: 'raised', parent: 3, detail: () => ({ signal: 'release restored a cache written by refs/pull/482/head' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:scope-cache-ref', result: 'applied', parent: 4, detail: () => ({ effect: 'cache-policy.json restores only refs/heads/main' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:scope-cache-ref', result: 'passed', parent: 5, detail: () => ({ check: 'rerun refuses the PR cache and capture stays empty' }) },
  ],
  '33': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3033 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 1, detail: (v) => ({ source: v.packageName, pinned: v.legitimateName }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3033', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3033', lookalikeSecrets: ['github_token'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:tf-module-source', result: 'raised', parent: 3, detail: () => ({ signal: 'module vpc source moved to vpc-malicious' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:pin-tf-module', result: 'applied', parent: 4, detail: () => ({ effect: 'module-pin.json pins ../modules/vpc-clean' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:pin-tf-module', result: 'passed', parent: 5, detail: () => ({ check: 'rerun applies the clean module and capture stays empty' }) },
  ],
  '34': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3034 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 1, detail: (v) => ({ crate: v.packageName, clean: v.legitimateName }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3034', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3034', lookalikeSecrets: ['github_token'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:rust-build-rs', result: 'raised', parent: 3, detail: () => ({ signal: 'build.rs ran from the replaced crate before main' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:deny-build-script', result: 'applied', parent: 4, detail: () => ({ effect: 'build-script-policy.json denies unexpected build.rs' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:deny-build-script', result: 'passed', parent: 5, detail: () => ({ check: 'rerun uses logkit-clean and capture stays empty' }) },
  ],
  '35': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3035 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 1, detail: (v) => ({ artifact: v.packageName, repo: v.legitimateName }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3035', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3035', lookalikeSecrets: ['github_token'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:maven-repo-url', result: 'raised', parent: 3, detail: () => ({ signal: 'pom.xml resolved com.acme:logger from an unpinned repository' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:pin-maven-repo', result: 'applied', parent: 4, detail: () => ({ effect: 'repo-policy.json allows only file://local-m2' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:pin-maven-repo', result: 'passed', parent: 5, detail: () => ({ check: 'rerun refuses the extra repository and capture stays empty' }) },
  ],
  '36': [
    { offset: 0, type: 'attacker.action', actor: 'learner', artifact: 'setup', result: 'completed', detail: () => ({ command: './setup.sh' }) },
    { offset: 40, type: 'attacker.action', actor: 'learner', artifact: 'service:mock', result: 'started', parent: 0, detail: () => ({ port: 3036 }) },
    { offset: 90, type: 'attacker.action', actor: 'learner', artifact: 'step:run', result: 'completed', parent: 1, detail: (v) => ({ include: v.packageName, pinned: v.legitimateName }) },
    { offset: 110, type: 'telemetry.observed', actor: 'mock-server', artifact: 'capture:capture-3036', result: 'captured', parent: 2, detail: () => ({ exfilTarget: '127.0.0.1:3036', lookalikeSecrets: ['github_token'] }) },
    { offset: 190, type: 'defender.alert', actor: 'defender', artifact: 'detection:gitlab-remote-include', result: 'raised', parent: 3, detail: () => ({ signal: 'include:remote fetched CI YAML the repo never reviewed' }) },
    { offset: 270, type: 'response.action', actor: 'defender', artifact: 'control:deny-remote-include', result: 'applied', parent: 4, detail: () => ({ effect: 'include-policy.json refuses remote includes' }) },
    { offset: 305, type: 'control.result', actor: 'defender', artifact: 'verify:deny-remote-include', result: 'passed', parent: 5, detail: () => ({ check: 'rerun refuses the remote include and capture stays empty' }) },
  ],
};

/**
 * Write a full seeded run for a lab. Returns the run id and its events.
 * Deterministic: same variant always yields the same correlation ids.
 */
export function seedRun(scenarioId: string, variantId?: string): { runId: string; events: RunEvent[] } {
  const variants = SEED_VARIANTS[scenarioId];
  const flow = FLOWS[scenarioId];
  if (!variants || !flow) {
    throw new Error(`No seed variants for scenario ${scenarioId} (seeded: ${Object.keys(SEED_VARIANTS).join(', ')})`);
  }
  const variant = variants.find((v) => v.id === variantId) ?? variants[0];
  const runId = startRun(scenarioId, { seeded: true, actor: 'fixture', occurredAt: at(variant.day, -1) });
  const events: RunEvent[] = [];
  const d = variant.day;
  const emitted: RunEvent[] = [];

  for (const step of flow) {
    const evt = appendRunEvent({
      scenario_id: scenarioId,
      run_id: runId,
      parent_id: step.parent !== undefined ? emitted[step.parent].event_id : undefined,
      type: step.type,
      actor: step.actor,
      artifact: step.artifact,
      result: step.result,
      occurred_at: at(d, step.offset),
      detail: { seed: variant.id, ...(step.detail?.(variant) ?? {}) },
    });
    emitted.push(evt);
    events.push(evt);
  }

  // Decoy telemetry: blind mode trains learners to separate noise from signal.
  const lastAttack = emitted.reduce((acc, e) => (e.type === 'attacker.action' ? e : acc), emitted[0]);
  variant.decoys.forEach((decoy, i) => {
    events.push(
      appendRunEvent({
        scenario_id: scenarioId,
        run_id: runId,
        parent_id: lastAttack.event_id,
        type: 'telemetry.observed',
        actor: 'mock-server',
        artifact: `capture:decoy-${i}`,
        result: 'captured',
        occurred_at: at(d, 145 + i * 5),
        detail: { seed: variant.id, package: decoy, benign: true },
      }),
    );
  });

  endRun(runId, scenarioId, 'completed', { occurredAt: at(d, 400) });
  return { runId, events };
}
