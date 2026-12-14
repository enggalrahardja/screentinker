'use strict';

const { homedir } = require('node:os');
const path = require('node:path');

module.exports = {
  apps: [{
    name: 'screentinker',
    cwd: path.join(__dirname, 'server'),
    script: 'server.js',
    interpreter: process.execPath,
    node_args: ['--env-file-if-exists=.env'],
    kill_timeout: 10000,
    stop_exit_codes: [78],
    env: {
      NODE_ENV: 'production',
      PORT: process.env.SCREENTINKER_PORT || '3022',
      SELF_HOSTED: 'true',
      DISABLE_REGISTRATION: 'true',
      DATA_DIR: process.env.SCREENTINKER_DATA_DIR || path.join(homedir(), '.local', 'share', 'screentinker'),
    },
  }],
};
