'use strict';

const { spawn } = require('node:child_process');
const { readFileSync } = require('node:fs');
const net = require('node:net');
const { parseEnv } = require('node:util');

function configuredPort() {
  if (process.env.PORT !== undefined) return Number(process.env.PORT || 3001);
  const envFile = readFileSync('.env', 'utf8');
  return Number(parseEnv(envFile).PORT || 3001);
}

function portInUse(port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', error => {
      if (error.code === 'EADDRINUSE') resolve(true);
      else reject(error);
    });
    probe.listen(port, '0.0.0.0', () => probe.close(() => resolve(false)));
  });
}

async function instanceOnPort(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/status`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
      await response.body?.cancel();
      return 'other';
    }

    const status = await response.json();
    const matches = status?.status === 'ok' && typeof status.version === 'string'
      && typeof status.screen_capture === 'boolean' && Number.isInteger(status.devices_connected);
    return matches ? 'screentinker' : 'other';
  } catch (error) {
    return error.cause?.code === 'ECONNREFUSED' ? 'none' : 'other';
  }
}

async function main() {
  let port;
  try { port = configuredPort(); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    port = 3001;
  }
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('PORT must be a whole number from 0 to 65535.');
  }
  if (port) {
    const instance = await instanceOnPort(port);
    if (instance === 'screentinker') {
      console.log(`ScreenTinker is already running at http://localhost:${port}/app`);
      return;
    }
    if (instance === 'other' || await portInUse(port)) {
      throw new Error(`Port ${port} is already in use and did not answer as ScreenTinker. Set a free PORT in server/.env or stop the process using it.`);
    }
  }

  const watcher = spawn(process.execPath, ['--watch', '--env-file-if-exists=.env', 'server.js'], { stdio: 'inherit' });
  // On Windows the shared console already delivers Ctrl+C to the watcher.
  if (process.platform !== 'win32') {
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => watcher.kill(signal));
  }
  watcher.once('error', reportError);
  watcher.once('exit', (code, signal) => {
    process.exitCode = code ?? (signal === 'SIGINT' || signal === 'SIGTERM' ? 0 : 1);
  });
}

function reportError(error) {
  console.error(`[dev] ${error.message}`);
  process.exitCode = 1;
}

main().catch(reportError);
