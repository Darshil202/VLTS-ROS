#!/usr/bin/env node
// ONE-COMMAND SETUP:  npm run setup
//   • checks Node version        • creates .env + generates secrets (.env.local)
//   • installs frontend packages • prepares the backend (Docker image is built on first start;
//                                  without Docker a Python venv is created instead)
//   • with --routing also builds the routing engine (OSRM + Ollama); otherwise `npm run start:full` does it on first use
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { FRONTEND, ROOT, bold, checkNode, die, dockerRunning, ensureSecrets, ensureVenv, findPython, hasDocker, info, loadEnv, ok, printLogins, run, step, warn } from './lib.mjs';

const withRouting = process.argv.includes('--routing');
const force = process.argv.includes('--force');

console.log(bold('VLTS-ROS setup'));

step('Checking prerequisites');
checkNode();
const docker = dockerRunning();
hasDocker() ? ok(`Docker + Compose found${docker ? '' : ' (but not running)'}`) : warn('Docker not found (needed only for the routing engine and `npm run start:docker`)');
findPython() ? ok('Python 3.10+ found') : (docker ? info('Python not found (not needed, the backend will run in Docker)') : warn('Neither Docker nor Python 3.10+ found: the backend cannot start. Install one of them.'));

step('Creating configuration');
const existed = existsSync(join(ROOT, '.env'));
loadEnv();
ok(existed ? '.env already exists, left untouched' : '.env created from .env.example');
const newPassword = ensureSecrets();
ok(newPassword ? '.env.local created (random JWT secret + first-admin password)' : '.env.local already has the secrets');
const env = loadEnv();

step('Installing frontend dependencies');
if (existsSync(join(FRONTEND, 'node_modules')) && !force) {
  ok('already installed (use `npm run setup -- --force` to reinstall)');
} else {
  const code = await run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: FRONTEND });
  if (code !== 0) die('npm ci failed. Check your internet connection and try again.');
  ok('frontend packages installed');
}

step('Preparing the backend');
if (docker) {
  ok('will run in Docker (image is built on first `npm start`)');
} else if (findPython()) {
  (await ensureVenv()) ? ok('Python environment ready (backend/.venv)') : warn('could not create backend/.venv, check the messages above');
} else {
  warn('skipped (no Docker, no Python)');
}

step('Setting up the routing engine (OSRM + Ollama)');
if (!withRouting) {
  info('skipped. It is built on first use by `npm run start:full` (or now with `npm run setup -- --routing`).');
} else if (!docker) {
  warn('Docker is not installed or not running, so the routing engine was skipped.');
  info('Install/start Docker, then run `npm run setup` again. Everything else works without it.');
} else {
  warn('First time only: downloads a map and preprocesses it (10-30 min, ~8 GB RAM).');
  const code = await run('node', [join('scripts', 'routing.mjs')]);
  if (code !== 0) warn('Routing engine setup failed (see above). The app still works; re-run `npm run setup` to retry.');
}

console.log(`\n${bold('Setup complete.')}  Start with:  ${bold('npm start')}   (add OSRM + Ollama: ${bold('npm run start:full')})`);
printLogins(env, newPassword);
