#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const art = path.join(__dirname, '../artifacts');
const pkl = path.join(art, 'model-unsafe.pkl');
const clean = path.join(art, 'model-clean.json');
if (fs.existsSync(pkl)) {
  console.log('FOUND pickle artifact', pkl);
}
if (fs.existsSync(clean)) {
  const j = JSON.parse(fs.readFileSync(clean, 'utf8'));
  console.log('clean format', j.format, 'sha256', j.sha256);
}
console.log('Refuse pickle.loads in serving paths. Pin sha256 and prefer json-weights.');
