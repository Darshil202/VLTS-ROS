#!/usr/bin/env node
// Builds and starts the routing engine (OSRM + Ollama + demo UI).   npm run setup:routing
// One-time: downloads the map, preprocesses it for OSRM (needs ~8 GB RAM, 10-30 min),
// then starts the services and pulls the Ollama model.
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { ROOT, bold, die, dockerMissingHelp, hasDocker, loadEnv, ok, run, step, warn } from './lib.mjs';

if (!hasDocker()) die(dockerMissingHelp);
const env = loadEnv();
const dataDir = join(ROOT, 'data', 'osrm');
const pbf = join(dataDir, 'map.osm.pbf');
mkdirSync(dataDir, { recursive: true });

step('Map data');
if (existsSync(pbf)) {
  ok('map.osm.pbf already downloaded');
} else {
  const url = env.OSM_URL;
  if (!url) die('OSM_URL is not set in .env');
  console.log(`  Downloading ${url}`);
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok || !res.body) die(`Download failed: HTTP ${res.status}. Check OSM_URL in .env`);
  const total = Number(res.headers.get('content-length')) || 0;
  let got = 0, lastPct = -1;
  const body = Readable.fromWeb(res.body);
  body.on('data', (chunk) => {
    got += chunk.length;
    const pct = total ? Math.floor((got / total) * 10) * 10 : Math.floor(got / 5e7);
    if (pct !== lastPct) { lastPct = pct; process.stdout.write(`\r  ${(got / 1e6).toFixed(0)} MB${total ? ` / ${(total / 1e6).toFixed(0)} MB` : ''}   `); }
  });
  try {
    await pipeline(body, createWriteStream(`${pbf}.part`));
  } catch (e) {
    rmSync(`${pbf}.part`, { force: true });
    die(`Download interrupted: ${e.message}`);
  }
  renameSync(`${pbf}.part`, pbf);
  console.log();
  ok('map downloaded');
}

step('Preprocessing map for OSRM (one-time, 10-30 min, ~8 GB RAM)');
if (existsSync(join(dataDir, 'map.osrm.mldgr'))) {
  ok('already preprocessed');
} else {
  for (const job of ['osrm-extract', 'osrm-partition', 'osrm-customize']) {
    console.log(`  ${job}…`);
    const code = await run('docker', ['compose', '--profile', 'routing-setup', 'run', '--rm', job]);
    if (code !== 0) die(`${job} failed. Not enough RAM is the usual cause. Try a smaller region in OSM_URL (delete data/osrm and re-run).`);
  }
  ok('preprocessing done');
}

step('Starting routing services');
if ((await run('docker', ['compose', '--profile', 'routing', 'up', '-d', '--build'])) !== 0) die('docker compose up failed');

step(`Pulling Ollama model ${env.OLLAMA_MODEL || 'llama3.2:3b'}`);
const pull = await run('docker', ['compose', 'exec', '-T', 'ollama', 'ollama', 'pull', env.OLLAMA_MODEL || 'llama3.2:3b']);
if (pull !== 0) warn('model pull failed. Routes still work; the AI brief will be empty. Retry: npm run setup:routing');

console.log(`\n${bold('Routing engine (OSRM + Ollama) is up.')}  The route planner in the app can use it now.`);
