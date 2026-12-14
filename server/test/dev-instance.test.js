'use strict';

const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { promisify } = require('node:util');

const run = promisify(execFile);
const launcher = path.join(__dirname, '..', 'scripts', 'dev.js');

async function listen(t, status) {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(status));
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  return server.address().port;
}

test('dev reads the port from .env and reuses an existing ScreenTinker instance', async t => {
  const port = await listen(t, { status: 'ok', version: '3.3.2', screen_capture: false, devices_connected: 0 });
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'screentinker-dev-test-'));
  const envFile = path.join(cwd, '.env');
  t.after(async () => {
    await fs.rm(envFile, { force: true });
    await fs.rmdir(cwd);
  });
  await fs.writeFile(envFile, `PORT=${port}\n`);
  const env = { ...process.env };
  delete env.PORT;

  const { stdout, stderr } = await run(process.execPath, [launcher], { cwd, env, timeout: 5000 });
  assert.ok(stdout.includes(`http://localhost:${port}/app`));
  assert.equal(stderr, '');
});

test('dev reports a port conflict for a generic health endpoint', async t => {
  const port = await listen(t, { status: 'ok', version: '1.0.0' });

  await assert.rejects(run(process.execPath, [launcher], {
    env: { ...process.env, PORT: String(port) },
    timeout: 5000,
  }), error => {
    assert.equal(error.code, 1);
    assert.ok(error.stderr.includes(`Port ${port} is already in use`));
    return true;
  });
});
