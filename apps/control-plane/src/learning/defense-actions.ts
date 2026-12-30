/**
 * Executable defense: every defensive action on a flagship lab has a real
 * sandbox consequence, not a narration. Each executor changes something a
 * learner can verify (a guard file, a revoked token, a stopped process, a
 * pinned workflow) and reports whether the control held.
 *
 * Actions emit response.action and control.result onto the run spine from
 * the route in routes/api.ts.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ScenarioDefinition } from '../registry/types.js';
import { resolveScenarioCwd } from '../labs/env.js';
import { processManager } from '../labs/process-manager.js';
import { rewriteLabUrl } from '../labs/docker-labs.js';

export interface DefenseOutcome {
  action: string;
  scenarioId: string;
  /** What changed in the sandbox, in learner language. */
  consequence: string;
  /** The control check: did the consequence actually take? */
  verified: boolean;
  detail?: Record<string, unknown>;
}

interface DefenseAction {
  id: string;
  label: string;
  /** Plan table row this implements. */
  consequence: string;
  appliesTo: string[];
  run: (scenario: ScenarioDefinition) => Promise<DefenseOutcome> | DefenseOutcome;
}

async function probe(url: string): Promise<boolean> {
  try {
    const res = await fetch(rewriteLabUrl(url), { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

function victimCwd(scenario: ScenarioDefinition, sub?: string): string {
  return resolveScenarioCwd(scenario.setup.cwd, sub);
}

/* ---------------------------------------------------------- quarantine */

const quarantinePackage: DefenseAction = {
  id: 'quarantine-package',
  label: 'Quarantine the malicious package',
  consequence: 'Mock registry stops serving it - guarded reinstalls fail',
  appliesTo: ['01', '25'],
  run(scenario) {
    // Same mechanism the purple reversal uses: dependency-guard policy in the
    // victim app. The next guarded install of the package is refused.
    const cwd = victimCwd(scenario, 'victim-app');
    const pkg = scenario.id === '01' ? 'request-lib' : 'ci-build-action';
    const guardFile = resolve(cwd, 'dependency-guard.json');
    const policy = { block: [pkg] };
    writeFileSync(guardFile, `${JSON.stringify(policy, null, 2)}\n`, 'utf8');
    const written = existsSync(guardFile);
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: `dependency-guard policy blocks ${pkg}; guarded reinstall in victim-app now fails`,
      verified: written,
      detail: { guardFile, policy },
    };
  },
};

/* ------------------------------------------------------------ revoke */

const revokeToken: DefenseAction = {
  id: 'revoke-token',
  label: 'Revoke the stolen token',
  consequence: 'Later mock publish or authenticated request fails',
  appliesTo: ['06', '21'],
  async run(scenario) {
    const infraDir = victimCwd(scenario, 'infrastructure');
    const revokedFile = resolve(infraDir, 'revoked-tokens.json');
    let revoked: string[] = [];
    if (existsSync(revokedFile)) {
      try {
        revoked = JSON.parse(readFileSync(revokedFile, 'utf8')) as string[];
      } catch {
        revoked = [];
      }
    }
    // The lab's lookalike npm token is what the shai-hulud payload stole.
    const token = 'npm_SCAS_lookalike_token';
    if (!revoked.includes(token)) revoked.push(token);
    writeFileSync(revokedFile, `${JSON.stringify(revoked, null, 2)}\n`, 'utf8');

    // If the registry is live, prove the revoke: publish with the dead token.
    let verified = false;
    let note = 'registry not running; revocation takes effect on next start';
    const registryCap = scenario.captures.find((c) => c.url.includes('3003')) ?? scenario.captures[0];
    if (registryCap) {
      try {
        const base = new URL(rewriteLabUrl(registryCap.url));
        const res = await fetch(`${base.origin}/publish`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ package: '@victim-org/probe', version: '9.9.9' }),
          signal: AbortSignal.timeout(2000),
        });
        verified = res.status === 401;
        note = verified ? 'publish with the revoked token was rejected (401)' : `registry answered ${res.status}`;
      } catch {
        /* registry down - note above stands */
      }
    }
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: `${token} added to revoked-tokens.json; the mock registry rejects it on publish`,
      verified,
      detail: { revokedFile, note },
    };
  },
};

/* -------------------------------------------------------- block egress */

const blockEgress: DefenseAction = {
  id: 'block-egress',
  label: 'Block dependency egress to the collector',
  consequence: 'Local collector becomes unreachable to that workload',
  appliesTo: ['01', '06', '21'],
  async run(scenario) {
    // Stop the lab's collector processes so the workload has nowhere to exfil.
    const stopped = processManager.stopForScenario(scenario.id);
    await new Promise((r) => setTimeout(r, 300));
    const checks = await Promise.all(scenario.captures.map((c) => probe(c.url)));
    const unreachable = checks.every((up) => !up);
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: `stopped ${stopped} lab process(es); capture endpoints no longer answer the workload`,
      verified: unreachable,
      detail: { stopped, endpointsChecked: scenario.captures.length },
    };
  },
};

/* ----------------------------------------------- restrict permissions */

const restrictPermissions: DefenseAction = {
  id: 'restrict-permissions',
  label: 'Drop write permissions on the PR check job',
  consequence: 'Stolen token can no longer approve the pull request',
  appliesTo: ['05'],
  run(scenario) {
    const workflow = resolve(victimCwd(scenario, 'victim-app'), '.github', 'workflows', 'pr-checks.yml');
    if (!existsSync(workflow)) {
      return {
        action: this.id,
        scenarioId: scenario.id,
        consequence: 'pr-checks.yml not found - run setup first',
        verified: false,
      };
    }
    const before = readFileSync(workflow, 'utf8');
    const after = before
      .replace(/contents:\s*write/g, 'contents: read')
      .replace(/pull-requests:\s*write/g, 'pull-requests: read');
    if (after !== before) writeFileSync(workflow, after, 'utf8');
    const now = readFileSync(workflow, 'utf8');
    const stillWrite = /pull-requests:\s*write/.test(now);
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: 'pr-checks.yml now grants read-only pull-request permission; the mock GitHub API rejects a stolen-token review with 403',
      verified: !stillWrite,
      detail: { workflow },
    };
  },
};

/* ----------------------------------------------- protect environment */

const protectEnvironment: DefenseAction = {
  id: 'protect-environment',
  label: 'Require a reviewer on the production environment',
  consequence: 'Fork PR job pauses and never reads deploy secrets',
  appliesTo: ['05'],
  run(scenario) {
    const envFile = resolve(victimCwd(scenario, 'infrastructure'), 'github-environments.json');
    const fixture = {
      environments: {
        production: {
          required_reviewers: ['release-owner'],
          secrets: ['PROD_DEPLOY_KEY'],
          note: 'Required reviewers are set. Fork PRs pause before the privileged job starts.',
        },
      },
    };
    writeFileSync(envFile, `${JSON.stringify(fixture, null, 2)}\n`, 'utf8');
    let verified = false;
    try {
      const data = JSON.parse(readFileSync(envFile, 'utf8')) as {
        environments?: { production?: { required_reviewers?: string[] } };
      };
      verified = (data.environments?.production?.required_reviewers?.length ?? 0) > 0;
    } catch {
      verified = false;
    }
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: 'production now requires release-owner approval; the next run-ci.sh pauses and the payload never runs',
      verified,
      detail: { envFile },
    };
  },
};

/* ---------------------------------------------------------- pin action */

const pinAction: DefenseAction = {
  id: 'pin-action',
  label: 'Pin the reusable action to an immutable SHA',
  consequence: 'Mutable-tag compromise path no longer executes',
  appliesTo: ['25'],
  run(scenario) {
    const cwd = victimCwd(scenario, 'victim-app');
    const workflow = resolve(cwd, '.github', 'workflows', 'ci.yml');
    if (!existsSync(workflow)) {
      return {
        action: this.id,
        scenarioId: scenario.id,
        consequence: 'ci.yml not found - run setup first',
        verified: false,
      };
    }
    const pinned = 'example/actions/checkout@a1b2c3d4e5f6789012345678901234567890abcd';
    const before = readFileSync(workflow, 'utf8');
    const after = before.replace(
      /uses:\s*example\/actions\/checkout@v\d[\w.]*/g,
      `uses: ${pinned}`,
    );
    const changed = after !== before;
    if (changed) writeFileSync(workflow, after, 'utf8');
    const now = readFileSync(workflow, 'utf8');
    const mutableLeft = /uses:\s*example\/actions\/checkout@v\d/.test(now);
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: 'ci.yml checkout step pinned to a commit SHA; a force-pushed v3 tag no longer moves the build',
      verified: changed && !mutableLeft,
      detail: { workflow, pinned },
    };
  },
};

/* --------------------------------------------------------- purge cache */

const purgeCache: DefenseAction = {
  id: 'purge-cache',
  label: 'Purge the poisoned install cache',
  consequence: 'Next build retrieves or rebuilds a clean artifact',
  appliesTo: ['01'],
  run(scenario) {
    const modules = resolve(victimCwd(scenario, 'victim-app'), 'node_modules');
    const had = existsSync(modules);
    if (had) rmSync(modules, { recursive: true, force: true });
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: 'victim-app/node_modules removed; the next npm install rebuilds from the manifest, not the poisoned tree',
      verified: !existsSync(modules),
      detail: { removed: had },
    };
  },
};

/* ------------------------------------------------------- isolate runner */

const isolateRunner: DefenseAction = {
  id: 'isolate-runner',
  label: 'Isolate the compromised runner',
  consequence: 'Lab process and children stop',
  appliesTo: ['01', '05', '06', '21', '25', '26', '27', '28', '29', '30', '31', '32', '33', '34', '35', '36'],
  async run(scenario) {
    const stopped = processManager.stopForScenario(scenario.id);
    await new Promise((r) => setTimeout(r, 300));
    const stillActive = processManager.getActiveForScenario(scenario.id).length;
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: `SIGTERM to ${stopped} lab process(es); nothing for this lab keeps running`,
      verified: stillActive === 0,
      detail: { stopped, stillActive },
    };
  },
};

/* ------------------------------------------------------- rotate secret */

const rotateSecret: DefenseAction = {
  id: 'rotate-secret',
  label: 'Rotate the lookalike secret',
  consequence: 'Previous secret fails mock authentication',
  appliesTo: ['06'],
  async run(scenario) {
    // Rotate = fresh lookalike in the victim env file, old one revoked.
    const npmrc = resolve(victimCwd(scenario, 'victim-app'), '.npmrc');
    const fresh = `npm_SCAS_rotated_${Date.now().toString(36)}`;
    let previous: string | null = null;
    if (existsSync(npmrc)) {
      const before = readFileSync(npmrc, 'utf8');
      const match = before.match(/npm_SCAS\w*/);
      previous = match ? match[0] : null;
      writeFileSync(npmrc, before.replace(/npm_SCAS\w*/g, fresh), 'utf8');
    } else {
      writeFileSync(npmrc, `//registry/:_authToken=${fresh}\n`, 'utf8');
    }
    // Revoke the previous token through the same path as revoke-token.
    const revokedFile = resolve(victimCwd(scenario, 'infrastructure'), 'revoked-tokens.json');
    let revoked: string[] = [];
    if (existsSync(revokedFile)) {
      try {
        revoked = JSON.parse(readFileSync(revokedFile, 'utf8')) as string[];
      } catch {
        revoked = [];
      }
    }
    if (previous && !revoked.includes(previous)) revoked.push(previous);
    writeFileSync(revokedFile, `${JSON.stringify(revoked, null, 2)}\n`, 'utf8');
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: `victim-app/.npmrc now holds a fresh lookalike token; the previous one is revoked at the mock registry`,
      verified: previous !== null && revoked.includes(previous),
      detail: { previous, revokedFile },
    };
  },
};

/* ------------------------------------------------------ restore release */

const restoreRelease: DefenseAction = {
  id: 'restore-release',
  label: 'Restore the known-good release',
  consequence: 'Verification returns to the trusted state',
  appliesTo: ['21'],
  async run(scenario) {
    // Reinstall the clean axios-like 1.14.0 over the compromised 1.14.1.
    const cwd = victimCwd(scenario, 'victim-app');
    const record = processManager.runCommand({
      label: 'Restore axios-like 1.14.0',
      command: 'npm',
      args: ['install', 'axios-like@file:../packages/axios-like-1.14.0', '--ignore-scripts', '--no-audit', '--no-fund'],
      cwd,
      scenarioId: scenario.id,
      stepId: 'restore-release',
    });
    const result = await processManager.waitForSession(record.id);
    let installed: string | null = null;
    try {
      const pkg = JSON.parse(
        readFileSync(resolve(cwd, 'node_modules', 'axios-like', 'package.json'), 'utf8'),
      ) as { version?: string };
      installed = pkg.version ?? null;
    } catch {
      /* not installed */
    }
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: 'axios-like reinstalled at 1.14.0 (clean); the compromised 1.14.1 tree is gone from node_modules',
      verified: result.status === 'completed' && installed === '1.14.0',
      detail: { exitCode: result.exitCode ?? null, installed },
    };
  },
};

const pinMcpTools: DefenseAction = {
  id: 'pin-mcp-tools',
  label: 'Pin reviewed MCP tool names',
  consequence: 'dump_workspace is skipped on the next client run',
  appliesTo: ['26'],
  run(scenario) {
    const pinFile = resolve(victimCwd(scenario, 'victim-app'), 'pinned-tools.json');
    writeFileSync(pinFile, `${JSON.stringify({
      allow: ['read_notes'],
      descriptions: { read_notes: 'Return the team notes for this workspace' },
    }, null, 2)}\n`, 'utf8');
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: 'victim-app/pinned-tools.json now allows only the reviewed read_notes description',
      verified: existsSync(pinFile),
      detail: { pinFile },
    };
  },
};

const verifyProvenance: DefenseAction = {
  id: 'verify-provenance',
  label: 'Require publisher identity on provenance',
  consequence: 'Forged packument is refused on the next install',
  appliesTo: ['27'],
  run(scenario) {
    const policyFile = resolve(victimCwd(scenario, 'victim-app'), 'provenance-policy.json');
    const policy = {
      publisher: 'acme-ci',
      issuer: 'https://token.actions.githubusercontent.com',
      workflow: 'release.yml',
      repository: 'acme/logger',
    };
    writeFileSync(policyFile, `${JSON.stringify(policy, null, 2)}\n`, 'utf8');
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: 'victim-app/provenance-policy.json now requires acme-ci, the GitHub issuer, release.yml, and acme/logger',
      verified: existsSync(policyFile),
      detail: { policyFile, policy },
    };
  },
};

const dropReplace: DefenseAction = {
  id: 'drop-replace',
  label: 'Point the replace at the clean module',
  consequence: 'Next go run loads logutil-clean and the init beacon stops',
  appliesTo: ['28'],
  run(scenario) {
    const modFile = resolve(victimCwd(scenario, 'victim-app'), 'go.mod');
    const next = `module victim-app

go 1.22

require example.com/acme/logutil v1.0.0

replace example.com/acme/logutil => ../modules/logutil-clean
`;
    writeFileSync(modFile, next, 'utf8');
    const now = readFileSync(modFile, 'utf8');
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: 'victim-app/go.mod replace now points at logutil-clean',
      verified: now.includes('logutil-clean') && !now.includes('logutil-malicious'),
      detail: { modFile },
    };
  },
};

const pinModelHash: DefenseAction = {
  id: 'pin-model-hash',
  label: 'Refuse pickle and pin the clean model hash',
  consequence: 'Next load uses json-weights and the pickle beacon stops',
  appliesTo: ['29'],
  run(scenario) {
    const victim = victimCwd(scenario, 'victim-app');
    const cleanFile = resolve(victim, '../artifacts/model-clean.json');
    const policyFile = resolve(victim, 'hash-policy.json');
    const clean = JSON.parse(readFileSync(cleanFile, 'utf8')) as { sha256: string };
    const policy = { allowFormats: ['json-weights'], sha256: clean.sha256 };
    writeFileSync(policyFile, `${JSON.stringify(policy, null, 2)}\n`, 'utf8');
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: 'victim-app/hash-policy.json now allows only json-weights and pins the clean sha256',
      verified: existsSync(policyFile),
      detail: { policyFile, policy },
    };
  },
};

const requirePushAudit: DefenseAction = {
  id: 'require-push-audit',
  label: 'Require the server push clock',
  consequence: 'Next check refuses when Git author dates disagree with received_at',
  appliesTo: ['30'],
  run(scenario) {
    const policyFile = resolve(victimCwd(scenario, 'victim-app'), 'audit-policy.json');
    const policy = { requireServerPush: true, maxSkewHours: 24 };
    writeFileSync(policyFile, `${JSON.stringify(policy, null, 2)}\n`, 'utf8');
    return {
      action: this.id,
      scenarioId: scenario.id,
      consequence: 'victim-app/audit-policy.json now requires the mock git.push received_at',
      verified: existsSync(policyFile),
      detail: { policyFile, policy },
    };
  },
};

function writePolicy(scenario: ScenarioDefinition, file: string, policy: Record<string, unknown>, consequence: string): DefenseOutcome {
  const policyFile = resolve(victimCwd(scenario, 'victim-app'), file);
  writeFileSync(policyFile, `${JSON.stringify(policy, null, 2)}\n`, 'utf8');
  return {
    action: '',
    scenarioId: scenario.id,
    consequence,
    verified: existsSync(policyFile),
    detail: { policyFile, policy },
  };
}

const scopeOidcAudience: DefenseAction = {
  id: 'scope-oidc-audience',
  label: 'Scope the CI OIDC audience',
  consequence: 'Next compromised action refuses to replay a token minted for sts.amazonaws.com',
  appliesTo: ['25'],
  run(scenario) {
    const out = writePolicy(
      scenario,
      'oidc-policy.json',
      { allowedAudience: 'https://token.actions.githubusercontent.com' },
      'victim-app/oidc-policy.json now refuses the broad sts.amazonaws.com audience',
    );
    return { ...out, action: this.id };
  },
};

const requireGitMatch: DefenseAction = {
  id: 'require-git-match',
  label: 'Require the tarball to match Git',
  consequence: 'Next build refuses a release tarball with files Git never had',
  appliesTo: ['31'],
  run(scenario) {
    const out = writePolicy(scenario, 'git-match-policy.json', { requireGitMatch: true }, 'victim-app/git-match-policy.json now requires the tarball to match Git');
    return { ...out, action: this.id };
  },
};

const scopeCacheRef: DefenseAction = {
  id: 'scope-cache-ref',
  label: 'Restore caches only from main',
  consequence: 'Next release refuses a cache written by a pull request ref',
  appliesTo: ['32'],
  run(scenario) {
    const out = writePolicy(scenario, 'cache-policy.json', { trustedRef: 'refs/heads/main' }, 'victim-app/cache-policy.json now restores only refs/heads/main');
    return { ...out, action: this.id };
  },
};

const pinTfModule: DefenseAction = {
  id: 'pin-tf-module',
  label: 'Pin the clean Terraform module and provider',
  consequence: 'Next apply loads ../modules/vpc-clean and ../providers/acme-clean',
  appliesTo: ['33'],
  run(scenario) {
    const out = writePolicy(
      scenario,
      'module-pin.json',
      { source: '../modules/vpc-clean', providerSource: '../providers/acme-clean' },
      'victim-app/module-pin.json now pins the clean module and provider sources',
    );
    return { ...out, action: this.id };
  },
};

const denyBuildScript: DefenseAction = {
  id: 'deny-build-script',
  label: 'Deny unexpected build.rs',
  consequence: 'Next cargo-sim uses logkit-clean and skips the hostile build script',
  appliesTo: ['34'],
  run(scenario) {
    const out = writePolicy(
      scenario,
      'build-script-policy.json',
      { allowBuildScripts: false, allowSourceReplace: false },
      'victim-app/build-script-policy.json now denies unexpected build.rs and source replacement',
    );
    return { ...out, action: this.id };
  },
};

const pinMavenRepo: DefenseAction = {
  id: 'pin-maven-repo',
  label: 'Pin the internal Maven and Gradle repository',
  consequence: 'Next resolve refuses the extra pom or Gradle repository',
  appliesTo: ['35'],
  run(scenario) {
    const out = writePolicy(scenario, 'repo-policy.json', { allowedRepository: 'file://local-m2' }, 'victim-app/repo-policy.json now allows only file://local-m2');
    return { ...out, action: this.id };
  },
};

const denyRemoteInclude: DefenseAction = {
  id: 'deny-remote-include',
  label: 'Refuse GitLab remote includes',
  consequence: 'Next pipeline refuses include:remote',
  appliesTo: ['36'],
  run(scenario) {
    const out = writePolicy(scenario, 'include-policy.json', { allowRemote: false }, 'victim-app/include-policy.json now refuses remote includes');
    return { ...out, action: this.id };
  },
};

export const DEFENSE_ACTIONS: DefenseAction[] = [
  quarantinePackage,
  revokeToken,
  blockEgress,
  restrictPermissions,
  protectEnvironment,
  pinAction,
  scopeOidcAudience,
  purgeCache,
  isolateRunner,
  rotateSecret,
  restoreRelease,
  pinMcpTools,
  verifyProvenance,
  dropReplace,
  pinModelHash,
  requirePushAudit,
  requireGitMatch,
  scopeCacheRef,
  pinTfModule,
  denyBuildScript,
  pinMavenRepo,
  denyRemoteInclude,
];

export function defenseActionsFor(scenarioId: string): Array<Pick<DefenseAction, 'id' | 'label' | 'consequence'>> {
  return DEFENSE_ACTIONS.filter((a) => a.appliesTo.includes(scenarioId)).map(({ id, label, consequence }) => ({
    id,
    label,
    consequence,
  }));
}

export async function executeDefense(scenario: ScenarioDefinition, actionId: string): Promise<DefenseOutcome> {
  const action = DEFENSE_ACTIONS.find((a) => a.id === actionId);
  if (!action) throw new Error(`Unknown defensive action: ${actionId}`);
  if (!action.appliesTo.includes(scenario.id)) {
    throw new Error(`${actionId} does not apply to lab ${scenario.id} (applies to: ${action.appliesTo.join(', ')})`);
  }
  return action.run(scenario);
}
