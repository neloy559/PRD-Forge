const { spawn } = require('child_process');
const fs = require('fs');

const logPath = '/home/z/my-project/dev.log';

function startServer() {
  const child = spawn('bun', ['run', 'dev'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: '/home/z/my-project',
    env: { ...process.env },
  });

  child.stdout.on('data', (data) => {
    fs.appendFileSync(logPath, data.toString());
  });
  child.stderr.on('data', (data) => {
    fs.appendFileSync(logPath, data.toString());
  });

  child.on('exit', (code) => {
    const now = new Date().toISOString();
    fs.appendFileSync(logPath, `\n[${now}] Server exited with code ${code}, restarting in 2s...\n`);
    setTimeout(startServer, 2000);
  });

  child.on('error', (err) => {
    const now = new Date().toISOString();
    fs.appendFileSync(logPath, `\n[${now}] Server error: ${err.message}, restarting in 2s...\n`);
    setTimeout(startServer, 2000);
  });
}

startServer();