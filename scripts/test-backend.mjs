#!/usr/bin/env node
// Runs the backend pytest suite in the Python venv (no Docker needed).   npm run test:backend
import { BACKEND, die, ensureVenv, run, venvPython } from './lib.mjs';

if (!(await ensureVenv())) die('Python 3.10+ is required to run the backend tests.');
const dev = await run(venvPython(), ['-m', 'pip', 'install', '--quiet', '-r', 'requirements-dev.txt'], { cwd: BACKEND });
if (dev !== 0) die('Could not install the test dependencies.');
process.exit(await run(venvPython(), ['-m', 'pytest', '-q'], { cwd: BACKEND }));
