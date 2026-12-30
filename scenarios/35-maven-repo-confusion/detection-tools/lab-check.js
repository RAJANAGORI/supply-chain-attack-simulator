#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const pom = fs.readFileSync(path.join(__dirname, '../victim-app/pom.xml'), 'utf8');
const gradlePath = path.join(__dirname, '../victim-app/build.gradle');
const gradle = fs.existsSync(gradlePath) ? fs.readFileSync(gradlePath, 'utf8') : '';
console.log(pom.trim());
if (gradle) console.log(gradle.trim());
if (pom.includes('127.0.0.1:3035/maven') || gradle.includes('127.0.0.1:3035/gradle')) {
  console.log('UNPINNED MAVEN OR GRADLE REPOSITORY');
  process.exit(0);
}
console.log('pom and gradle repositories look pinned');
