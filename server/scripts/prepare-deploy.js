'use strict';

const { guardNode } = require('../lib/node-guard');
const { missingDeps, preflight, staleDeps } = require('../lib/preflight-deps');

guardNode();
process.env.NODE_ENV = 'production';

// Reuse ScreenTinker's lockfile reconciliation so a normal deploy keeps its installed tree.
preflight();

const problems = [
  ...missingDeps().map(name => `${name}: missing`),
  ...staleDeps().map(({ name, installed, locked }) => `${name}: installed ${installed}, expected ${locked}`),
];
if (problems.length) {
  console.error('ScreenTinker dependencies are not ready:\n' + problems.join('\n'));
  process.exitCode = 1;
} else {
  console.log('ScreenTinker dependencies match server/package-lock.json.');
}
