#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const binPath = realpathSync(fileURLToPath(import.meta.url));
const require = createRequire(binPath);
const cliEntry = fileURLToPath(new URL('../src/cli/index.ts', pathToFileURL(binPath)));

let tsxCli;
try {
  tsxCli = require.resolve('tsx/cli');
} catch {
  console.error('dtask: local tsx is not installed. Run "npm install" in the dtask package directory.');
  process.exit(1);
}

const child = spawn(process.execPath, [tsxCli, cliEntry, ...process.argv.slice(2)], {
  stdio: 'inherit',
});

child.on('error', error => {
  console.error(`dtask: failed to start: ${error.message}`);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exitCode = code ?? 1;
});
