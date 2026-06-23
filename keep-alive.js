// keep-alive.js — Ensures the Next.js dev server stays running
const { spawn } = require('child_process');
const fs = require('fs');
const logFile = '/home/z/my-project/dev.log';

function startServer() {
  const logStream = fs.createWriteStream(logFile, { flags: 'a' });
  const child = spawn('npx', ['next', 'dev', '-p', '3000'], {
    stdio: ['ignore', logStream, logStream],
    env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=2048' },
  });

  child.on('exit', (code) => {
    const now = new Date().toISOString();
    fs.appendFileSync(logFile, `\n[${now}] Server exited with code ${code}, restarting in 2s...\n`);
    setTimeout(startServer, 2000);
  });

  child.on('error', (err) => {
    const now = new Date().toISOString();
    fs.appendFileSync(logFile, `\n[${now}] Server error: ${err.message}, restarting in 2s...\n`);
    setTimeout(startServer, 2000);
  });

  return child;
}

startServer();