#!/usr/bin/env node
// Development only: wipe the database and re-seed it.   npm run reset-db
// Works on the Docker database if the api container is running, else on backend/vlts.db.
import { spawnSync } from 'node:child_process';
import { BACKEND, die, ensureVenv, loadEnv, ok, run, venvPython } from './lib.mjs';

const env = loadEnv();
const demo = (env.SEED_DEMO_DATA || 'true') === 'true' ? ['--demo'] : [];
const inDocker = spawnSync('docker', ['compose', 'ps', '--status', 'running', '-q', 'api'], { encoding: 'utf8', shell: process.platform === 'win32' }).stdout?.trim();

if (inDocker) {
  if ((await run('docker', ['compose', 'exec', '-T', 'api', 'python', 'init_db.py', '--reset'])) !== 0) die('reset failed');
  await run('docker', ['compose', 'exec', '-T', 'api', 'python', 'seed_data.py', ...demo]);
} else {
  if (!(await ensureVenv())) die('Neither the api container is running nor Python 3.10+ is available.');
  const opts = { cwd: BACKEND, env: { ...process.env, ...env, DATABASE_URL: 'sqlite:///./vlts.db' } };
  if ((await run(venvPython(), ['init_db.py', '--reset'], opts)) !== 0) die('reset failed');
  await run(venvPython(), ['seed_data.py', ...demo], opts);
}
ok('database reset');
