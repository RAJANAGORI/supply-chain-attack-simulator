#!/usr/bin/env node
/**
 * SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori - Supply Chain Attack Simulator
 * Scenario 5: privileged workflow scanner
 *
 * Scans a target directory (usually victim-app) for:
 *   - pull_request_target (privileged trigger)
 *   - checkout of github.event.pull_request.head
 *   - write permissions on a PR-triggered job
 *   - environment secrets in scope
 *   - issue-comment / PR title script injection
 *   - leftover mutable action tags
 *
 * Usage:
 *   node detection-tools/workflow-injection-scanner.js victim-app
 */

'use strict';

const fs = require('fs');
const path = require('path');

function scanFile(filePath, patterns) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const findings = [];

  lines.forEach((line, idx) => {
    patterns.forEach(({ pattern, name }) => {
      if (pattern.test(line)) {
        findings.push({ line: idx + 1, name, text: line.trim() });
      }
    });
  });

  return findings;
}

function scanDirectory(targetPath) {
  const workflowsDir = path.join(targetPath, '.github', 'workflows');
  const actionsDir = path.join(targetPath, '.github', 'actions');

  const workflowPatterns = [
    { pattern: /pull_request_target/, name: 'PRIVILEGED TRIGGER - pull_request_target runs with repo token and secrets' },
    { pattern: /github\.event\.pull_request\.head/, name: 'UNSAFE CHECKOUT - PR head under a privileged trigger' },
    { pattern: /contents:\s*write/, name: 'WRITE PERMISSION - contents: write on this job' },
    { pattern: /pull-requests:\s*write/, name: 'WRITE PERMISSION - pull-requests: write on this job' },
    { pattern: /^\s*environment:\s*\S+/, name: 'ENVIRONMENT SECRETS - job can read environment secrets' },
    { pattern: /github\.event\.comment\.body/, name: 'SCRIPT INJECTION - comment body interpolated into a run step' },
    { pattern: /github\.event\.(issue|pull_request)\.title/, name: 'SCRIPT INJECTION - issue or PR title interpolated into a run step' },
    { pattern: /^\s*-?\s*uses:\s*[^@\s]+@v\d+\.?\d*$/, name: 'MUTABLE TAG - action pinned to a version tag' },
    { pattern: /GITHUB_TOKEN|secrets\./, name: 'Secret referenced in workflow' },
  ];

  const actionJsPatterns = [
    { pattern: /TESTBENCH_MODE/, name: 'TESTBENCH_MODE gate' },
    { pattern: /127\.0\.0\.1|localhost/, name: 'Localhost reference' },
    { pattern: /process\.env/, name: 'Environment variable access' },
    { pattern: /http\.request|https\.request|fetch\(/, name: 'Outbound HTTP request' },
  ];

  let findings = [];

  if (fs.existsSync(workflowsDir)) {
    fs.readdirSync(workflowsDir).forEach((file) => {
      if (!file.endsWith('.yml') && !file.endsWith('.yaml')) {
        return;
      }
      const filePath = path.join(workflowsDir, file);
      const fileFindings = scanFile(filePath, workflowPatterns);
      if (fileFindings.length > 0) {
        findings.push({ file: filePath, items: fileFindings });
      }
    });
  }

  if (fs.existsSync(actionsDir)) {
    fs.readdirSync(actionsDir).forEach((action) => {
      const actionPath = path.join(actionsDir, action);
      const mainFile = path.join(actionPath, 'index.js');
      if (fs.existsSync(mainFile)) {
        const fileFindings = scanFile(mainFile, actionJsPatterns);
        if (fileFindings.length > 0) {
          findings.push({ file: mainFile, items: fileFindings });
        }
      }
    });
  }

  const siblingPr = path.join(path.dirname(targetPath), 'attacker-pr', 'tools', 'preflight.js');
  if (fs.existsSync(siblingPr)) {
    const fileFindings = scanFile(siblingPr, actionJsPatterns);
    if (fileFindings.length > 0) {
      findings.push({ file: siblingPr, items: fileFindings });
    }
  }

  console.log(`Scanning: ${targetPath}\n`);

  if (findings.length === 0) {
    console.log('No obvious privileged-workflow IOCs detected.');
    return;
  }

  findings.forEach(({ file, items }) => {
    console.log(`File: ${file}`);
    items.forEach((item) => {
      console.log(`  line ${item.line}: ${item.name}`);
      console.log(`    ${item.text}`);
    });
    console.log('');
  });

  console.log('-'.repeat(60));
  console.log('Suspicious activity detected: review pull_request_target, PR-head checkout, write tokens, and secret exposure.');
}

const target = process.argv[2] || path.join(__dirname, '..', 'victim-app');
scanDirectory(target);
