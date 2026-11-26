// Shared helpers for the setup/start scripts. Pure Node, no dependencies,
// works the same on Windows, macOS and Linux.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, copyFileSync, appendFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const FRONTEND = join(ROOT, 'frontend');
export const BACKEND = join(ROOT, 'backend');

const c = (code) => (s) => (process.stdout.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s);
export const bold = c(1), green = c(32), yellow = c(33), red = c(31), dim = c(2), cyan = c(36);
export const step = (msg) => console.log(`\n${cyan('▶')} ${bold(msg)}`);
export const ok = (msg) => console.log(`  ${green('✔')} ${msg}`);
export const warn = (msg) => console.log(`  ${yellow('!')} ${msg}`);
export const info = (msg) => console.log(`  ${dim(msg)}`);
export function die(msg) {
  console.error(`\n${red('✖')} ${msg}\n`);
  process.exit(1);
}

const parseEnv = (file) => {
  const values = {};
  if (!existsSync(file)) return values;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([^#]*)/);
    if (m) values[m[1]] = m[2].trim();
  }
  return values;
};

/** Make sure .env exists (copied from .env.example) and return its values, plus the secrets in .env.local. */
export function loadEnv() {
  const envFile = join(ROOT, '.env');
  if (!existsSync(envFile)) copyFileSync(join(ROOT, '.env.example'), envFile);
  const values = { ...parseEnv(envFile), ...parseEnv(join(ROOT, '.env.local')) };
  // Real environment variables win over the files, like Docker Compose does.
  const env = { ...values, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k in values)) };
  env.BACKEND_PORT ||= '8000';
  env.BACKEND_URL ||= `http://localhost:${env.BACKEND_PORT}`;
  return env;
}

/**
 * Create .env.local with a random JWT secret and a random first-admin password
 * (only what is missing). Returns the new admin password if one was just created.
 */
export function ensureSecrets() {
  const file = join(ROOT, '.env.local');
  if (!existsSync(file)) writeFileSync(file, '', { mode: 0o600 });
  const have = parseEnv(file);
  let created;
  if (!have.JWT_SECRET_KEY) appendFileSync(file, `JWT_SECRET_KEY=${randomBytes(32).toString('hex')}\n`);
  if (!have.ADMIN_PASSWORD) {
    created = randomBytes(10).toString('hex');
    appendFileSync(file, `ADMIN_PASSWORD=${created}\n`);
  }
  return created;
}

/** Print how to log in. Only the very first run knows the generated admin password. */
export function printLogins(env, newAdminPassword) {
  const admin = env.ADMIN_EMAIL || 'admin@vlts.in';
  const pw = newAdminPassword || env.ADMIN_PASSWORD;
  console.log(`  First admin login:  ${bold(admin)} / ${bold(pw || '(see ADMIN_PASSWORD in .env.local)')}`);
  if ((env.SEED_DEMO_DATA || 'true') === 'true') {
    console.log(`  ${dim('Demo users (one per role), password Demo@12345! :')}`);
    console.log(`  ${dim('admin@vlts.demo  planner@vlts.demo  monitor@vlts.demo  manager.ahd@vlts.demo  fci.vad@vlts.demo  transporter1@vlts.demo')}`);
  }
}

/** Run a command, streaming its output. Resolves with the exit code. */
export function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32', cwd: ROOT, ...opts });
    child.on('error', () => resolve(127));
    child.on('close', (code) => resolve(code ?? 1));
  });
}

export function canRun(cmd, args = ['--version']) {
  const r = spawnSync(cmd, args, { stdio: 'ignore', shell: process.platform === 'win32' });
  return r.status === 0;
}

export const hasDocker = () => canRun('docker', ['compose', 'version']);
/** Docker installed AND its engine is actually running. */
export const dockerRunning = () => hasDocker() && canRun('docker', ['info']);
/** True once the one-time map preprocessing has finished. */
export const routingReady = () => existsSync(join(ROOT, 'data', 'osrm', 'map.osrm.mldgr'));

/** Angular 21 supports Node ^20.19 || ^22.12 || >=24. */
export function checkNode() {
  const [maj, min] = process.versions.node.split('.').map(Number);
  const good = (maj === 20 && min >= 19) || (maj === 22 && min >= 12) || maj >= 24;
  if (!good) {
    die(
      `Node ${process.versions.node} is too old for Angular 21.\n` +
        `  Install Node 22 LTS or newer from https://nodejs.org (or use Docker: docker compose up --build).`,
    );
  }
  ok(`Node ${process.versions.node}`);
}

export const dockerMissingHelp =
  'Docker with Compose v2 is required for this. Install Docker Desktop (Windows/macOS) or Docker Engine + the compose plugin (Linux): https://docs.docker.com/get-docker/';

/** Python 3.10+ (needed to run the backend without Docker). Returns the command or null. */
export function findPython() {
  for (const cmd of process.platform === 'win32' ? ['py', 'python', 'python3'] : ['python3', 'python']) {
    const r = spawnSync(cmd, ['-c', 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)'], { stdio: 'ignore', shell: process.platform === 'win32' });
    if (r.status === 0) return cmd;
  }
  return null;
}

export const venvPython = () =>
  join(BACKEND, '.venv', process.platform === 'win32' ? join('Scripts', 'python.exe') : join('bin', 'python'));

/** Create backend/.venv and install the API's packages (once). Returns false if it could not. */
export async function ensureVenv() {
  const py = venvPython();
  const marker = join(BACKEND, '.venv', '.deps-installed');
  if (existsSync(py) && existsSync(marker)) return true;
  const sys = findPython();
  if (!sys) return false;
  if (!existsSync(py) && (await run(sys, ['-m', 'venv', '.venv'], { cwd: BACKEND })) !== 0) return false;
  const code = await run(py, ['-m', 'pip', 'install', '--quiet', '-r', 'requirements.txt'], { cwd: BACKEND });
  if (code !== 0) return false;
  writeFileSync(marker, 'ok');
  return true;
}

/** Is the backend answering? */
export async function backendUp(url) {
  try {
    return (await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(2500) })).ok;
  } catch {
    return false;
  }
}

export async function waitForBackend(url, seconds = 120) {
  for (let i = 0; i < seconds; i++) {
    if (await backendUp(url)) return true;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}
