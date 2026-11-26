#!/usr/bin/env node
// ONE-COMMAND START:  npm start
//   npm start                      backend + Angular dev server, NO OSRM/Ollama   → http://localhost:4200
//   npm run start:full             same, plus OSRM + Ollama (builds the map first time)
//   npm run start:docker           API + UI as production build in Docker, no OSRM/Ollama → http://localhost:8080
//   npm run start:docker:full      same, plus OSRM + Ollama
// Flags: --routing (add OSRM + Ollama), --docker (production build in Docker), --local (backend with Python even if Docker exists)
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { BACKEND, FRONTEND, bold, checkNode, die, dim, dockerMissingHelp, dockerRunning, ensureSecrets, ensureVenv, findPython, hasDocker, loadEnv, ok, printLogins, routingReady, run, step, venvPython, warn, backendUp, waitForBackend } from './lib.mjs';

const args = new Set(process.argv.slice(2));
const newPassword = ensureSecrets();
const env = loadEnv();

const wantRouting = args.has('--routing');

/** Routing needs Docker and a one-time map build. Do the build now if it hasn't been done. */
async function prepareRouting() {
  if (!dockerRunning()) die(`The routing engine (OSRM + Ollama) needs Docker running.\n  ${dockerMissingHelp}\n  Or start without it: npm start`);
  if (!routingReady()) {
    step('Routing engine: first-time setup (downloads a map, 10-30 min, ~8 GB RAM)');
    if ((await run('node', [join('scripts', 'routing.mjs')])) !== 0) die('Routing engine setup failed (see above). You can still run without it: npm start');
  }
}

if (args.has('--docker')) {
  if (!hasDocker()) die(dockerMissingHelp);
  if (wantRouting) await prepareRouting();
  const profile = wantRouting ? ['--profile', 'routing'] : [];
  step(`Starting with Docker${wantRouting ? ' + routing engine' : ''} (first run builds the images, give it a minute)`);
  console.log(`  App will be at ${bold(`http://localhost:${env.FRONTEND_PORT || 8080}`)}`);
  printLogins(env, newPassword);
  console.log();
  process.exit(await run('docker', ['compose', ...profile, 'up', '--build']));
}

checkNode();

if (!existsSync(join(FRONTEND, 'node_modules'))) {
  step('First run: installing dependencies');
  const code = await run('node', [join('scripts', 'setup.mjs')]);
  if (code !== 0) process.exit(code);
}

const backend = env.BACKEND_URL;
const port = env.DEV_PORT || '4200';
if (wantRouting) await prepareRouting();
const docker = dockerRunning();
const routing = wantRouting;
let dockerStarted = false;
let localApi = null;

// ── 1. Backend ────────────────────────────────────────────────
step(`Backend (${backend})`);
if (await backendUp(backend)) {
  ok('already running, using it');
} else if (!/^https?:\/\/(localhost|127\.0\.0\.1)/.test(backend)) {
  warn(`${backend} is not reachable. The UI will start, but login and data calls will fail.`);
} else if (docker && !args.has('--local')) {
  console.log(dim('  starting in Docker (first run builds the image)…'));
  const profile = routing ? ['--profile', 'routing'] : [];
  dockerStarted = (await run('docker', ['compose', ...profile, 'up', '-d', '--build', 'api', ...(routing ? ['osrm', 'ollama'] : [])])) === 0;
  if (dockerStarted && (await waitForBackend(backend))) ok('backend is up');
  else warn('backend did not come up. Check `npm run logs`.');
} else if (findPython()) {
  console.log(dim('  starting with Python (backend/.venv)…'));
  if (!(await ensureVenv())) die('Could not set up the Python environment (backend/.venv). See the messages above.');
  const py = venvPython();
  const bport = new URL(backend).port || '8000';
  const localEnv = {
    ...process.env,
    ...env,
    DATABASE_URL: 'sqlite:///./vlts.db',
    OSRM_URL: `http://localhost:${env.OSRM_PORT || 5001}`,
    OLLAMA_URL: `http://localhost:${env.OLLAMA_PORT || 11434}`,
    PYTHONUNBUFFERED: '1',
  };
  const opts = { cwd: BACKEND, env: localEnv };
  if ((await run(py, ['init_db.py'], opts)) !== 0) die('Database initialisation failed.');
  const seed = (env.SEED_DEMO_DATA || 'true') === 'true' ? ['seed_data.py', '--demo'] : ['seed_data.py'];
  if ((await run(py, seed, opts)) !== 0) die('Database seeding failed.');
  localApi = spawn(py, ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', bport], { stdio: 'inherit', ...opts });
  localApi.on('error', () => {});
  if (await waitForBackend(backend, 40)) ok('backend is up');
  else warn('backend did not come up. See its output above.');
} else {
  warn('No Docker and no Python 3.10+ found, so the backend cannot be started. The UI will start, but login and data calls will fail.');
}
if (await backendUp(backend)) {
  console.log(`  API docs: ${bold(`${backend}/api/docs`)}`);
  printLogins(env, newPassword);
}

// ── 2. Routing engine (optional) ──────────────────────────────
step('Routing engine (OSRM + Ollama)');
if (routing && !dockerStarted) {
  const up = (await run('docker', ['compose', '--profile', 'routing', 'up', '-d', 'osrm', 'ollama'])) === 0;
  up ? (dockerStarted = true, ok('running')) : warn('could not start routing services');
} else if (routing) {
  ok('running');
} else {
  console.log(dim('  not started. Only the route planner needs it: use `npm run start:full` to include it.'));
}

// ── 3. Frontend ───────────────────────────────────────────────
step('Starting frontend');
console.log(`  Open ${bold(`http://localhost:${port}`)}   ${dim('(Ctrl+C to stop)')}\n`);
process.on('SIGINT', () => {}); // let the dev server exit first, then we clean up below
const code = await run('npm', ['start', '--', '--port', port], { cwd: FRONTEND, env: { ...process.env, BACKEND_URL: backend } });

if (localApi) localApi.kill();
if (dockerStarted) {
  step('Stopping Docker services');
  await run('docker', ['compose', '--profile', 'routing', 'stop']);
}
process.exit(code);
