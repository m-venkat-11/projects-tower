import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const isWatch = process.argv.includes('--watch');
const DEBOUNCE_MS = 10_000;
const TSC_BIN = path.resolve('node_modules/typescript/bin/tsc');

let timer = null;
let syncing = false;
let pending = false;

function runGit(args, extraEnv = {}) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...extraEnv },
  }).trim();
}

function syncNow() {
  if (syncing) {
    pending = true;
    return;
  }
  syncing = true;
  try {
    const status = runGit(['status', '--porcelain']);
    if (!status) {
      if (!isWatch) console.log('[auto-sync] Working tree clean — nothing to push.');
      return;
    }

    console.log('[auto-sync] Validating TypeScript before committing...');
    const tsc = spawnSync(process.execPath, [TSC_BIN, '--noEmit'], {
      stdio: 'inherit',
    });
    if (tsc.status !== 0) {
      console.error('[auto-sync] TypeScript errors detected — skipping auto-push until fixed.');
      return;
    }

    const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
    runGit(['add', '-A']);
    // Re-check staged diff in case ignored/unchanged files resolved cleanly
    const staged = runGit(['diff', '--cached', '--name-only']);
    if (!staged) return;

    runGit(['commit', '-m', `sync: update WORLDPORT (${stamp})`], {
      WORLDPORT_SYNCING: '1',
    });
    console.log('[auto-sync] Pushing committed changes to origin/main (triggers Vercel)...');
    execFileSync('git', ['push', 'origin', 'HEAD'], { stdio: 'inherit' });
    console.log('[auto-sync] Pushed to GitHub & queued Vercel deployment cleanly.');
  } catch (err) {
    console.error('[auto-sync] Sync failed:', err instanceof Error ? err.message : err);
  } finally {
    syncing = false;
    if (pending) {
      pending = false;
      scheduleSync();
    }
  }
}

function scheduleSync() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(syncNow, DEBOUNCE_MS);
}

if (!isWatch) {
  syncNow();
} else {
  const watchTargets = ['src', 'public', 'scripts', 'docs', 'index.html', 'package.json', 'vercel.json', 'tsconfig.json', 'vite.config.ts'];
  const ignoredSegments = new Set(['.git', 'node_modules', 'dist', '.vercel', 'coverage']);

  for (const target of watchTargets) {
    const abs = path.resolve(target);
    if (!fs.existsSync(abs)) continue;
    const isDir = fs.statSync(abs).isDirectory();
    fs.watch(abs, { recursive: isDir && (process.platform === 'win32' || process.platform === 'darwin') }, (_evt, filename) => {
      const name = String(filename ?? '');
      if (name && [...ignoredSegments].some((seg) => name.includes(seg))) return;
      if (name.endsWith('.log') || name.endsWith('.tmp')) return;
      scheduleSync();
    });
  }

  console.log(`[auto-sync] Watching project files (${DEBOUNCE_MS / 1000}s quiet debounce) -> GitHub origin/main -> Vercel.`);
  // Initial check in case edits already exist when started
  syncNow();
}
