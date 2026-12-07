#!/usr/bin/env node
/**
 * Grammar: Battleships launcher
 * Lets you boot the game either in a separate standalone App Window (Chrome/Edge/Brave --app mode)
 * or in your default Web Browser.
 *
 * Usage:
 *   node launch.mjs              # Interactive prompt (1 = Separate App Window, 2 = Web Browser)
 *   node launch.mjs --app        # Boot directly in a separate app window
 *   node launch.mjs --browser    # Boot directly in the default web browser
 *   node launch.mjs --prod       # Run the built production server (server.js) instead of Vite dev
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { checkForUpdate, getLocalVersion, performUpdate } from './update.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ARGS = new Set(process.argv.slice(2));
const USE_PROD = ARGS.has('--prod');

function stripAnsi(str) {
  return str.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '');
}

async function chooseMode() {
  if (ARGS.has('--app') || ARGS.has('-a')) return 'app';
  if (ARGS.has('--browser') || ARGS.has('-b')) return 'browser';

  if (!process.stdin.isTTY) return 'app';

  const ver = getLocalVersion();
  const updateInfo = await checkForUpdate({ timeoutMs: 1500 }).catch(() => null);

  console.log('');
  console.log('==================================================');
  console.log(`   GRAMMAR: BATTLESHIPS (v${ver}) - LAUNCHER`);
  console.log('==================================================');
  if (updateInfo && updateInfo.ok && updateInfo.updateAvailable) {
    console.log(`  *** UPDATE AVAILABLE: v${updateInfo.latestVersion} (choose 3!) ***`);
    console.log('--------------------------------------------------');
  }
  console.log('  [1] Separate Window (App Mode)  [Default]');
  console.log('  [2] Web Browser (Default Browser)');
  console.log('  [3] Check & Install Updates (No Reinstall)');
  console.log('==================================================');
  console.log('');

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = q => new Promise(resolve => rl.question(q, resolve));

  try {
    while (true) {
      const answer = (await ask('Choose an option (1, 2, or 3) [1]: ')).trim().toLowerCase();
      if (answer === '' || answer === '1' || answer === 'app' || answer === 'a' || answer === 'window') {
        return 'app';
      }
      if (answer === '2' || answer === 'browser' || answer === 'b' || answer === 'web') {
        return 'browser';
      }
      if (answer === '3' || answer === 'update' || answer === 'u') {
        rl.close();
        console.log('');
        const res = await performUpdate();
        if (!res.ok) {
          console.error('Update failed:', res.error);
        }
        console.log('');
        return chooseMode();
      }
      console.log('Please enter 1 (App Window), 2 (Web Browser), or 3 (Update Game).');
    }
  } finally {
    rl.close();
  }
}

function findChromiumBrowser() {
  const platform = process.platform;

  if (platform === 'win32') {
    const roots = [
      process.env.PROGRAMFILES,
      process.env['PROGRAMFILES(X86)'],
      process.env.LOCALAPPDATA
    ].filter(Boolean);

    const relPaths = [
      'Google\\Chrome\\Application\\chrome.exe',
      'Microsoft\\Edge\\Application\\msedge.exe',
      'BraveSoftware\\Brave-Browser\\Application\\brave.exe',
      'Chromium\\Application\\chrome.exe'
    ];

    for (const rel of relPaths) {
      for (const base of roots) {
        const full = path.join(base, rel);
        if (fs.existsSync(full)) return full;
      }
    }
    return null;
  }

  if (platform === 'darwin') {
    const candidates = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
      '/Applications/Chromium.app/Contents/MacOS/Chromium'
    ];
    return candidates.find(p => fs.existsSync(p)) || null;
  }

  // Linux / Unix
  const dirs = (process.env.PATH || '').split(':').filter(Boolean);
  const bins = ['google-chrome', 'google-chrome-stable', 'microsoft-edge', 'chromium', 'chromium-browser', 'brave-browser'];
  for (const bin of bins) {
    for (const dir of dirs) {
      const full = path.join(dir, bin);
      if (fs.existsSync(full)) return full;
    }
  }
  return null;
}

function openInDefaultBrowser(url) {
  let child;
  if (process.platform === 'win32') {
    child = spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true });
  } else if (process.platform === 'darwin') {
    child = spawn('open', [url], { detached: true, stdio: 'ignore' });
  } else {
    child = spawn('xdg-open', [url], { detached: true, stdio: 'ignore' });
  }
  child.unref();
}

function openInAppWindow(url) {
  const browser = findChromiumBrowser();
  if (!browser) {
    console.log('\nNo Chromium-based browser (Chrome, Edge, Brave) found for App Mode. Opening in your default browser instead...\n');
    openInDefaultBrowser(url);
    return;
  }

  console.log(`\nOpening Grammar: Battleships in a separate app window (${path.basename(browser)})...\n`);
  const child = spawn(
    browser,
    [`--app=${url}`, '--window-size=1440,900', '--new-window'],
    { detached: true, stdio: 'ignore' }
  );
  child.on('error', () => {
    console.log('\nCould not launch App Mode window. Falling back to your default web browser...\n');
    openInDefaultBrowser(url);
  });
  child.unref();
}

function probeUrl(url) {
  return new Promise(resolve => {
    const req = http.get(url, res => {
      res.resume();
      resolve(true);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function main() {
  const mode = await chooseMode();
  const modeLabel = mode === 'app' ? 'Separate App Window' : 'Web Browser';
  console.log(`\nStarting Grammar: Battleships (${modeLabel})...`);
  console.log('Keep this window open while playing. Press Ctrl+C or close this window to stop the server.\n');

  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const serverEntry = USE_PROD ? path.join(ROOT, 'server.js') : viteBin;

  if (!fs.existsSync(serverEntry)) {
    console.error(`Could not find ${path.relative(ROOT, serverEntry)}. Run "npm install" first.`);
    process.exit(1);
  }

  const serverProc = spawn(process.execPath, [serverEntry], {
    cwd: ROOT,
    env: { ...process.env, NO_OPEN: '1', FORCE_COLOR: '1' },
    stdio: ['inherit', 'pipe', 'pipe']
  });

  let opened = false;
  const triggerOpen = url => {
    if (opened) return;
    opened = true;
    if (mode === 'app') {
      openInAppWindow(url);
    } else {
      console.log(`\nOpening ${url} in your default web browser...\n`);
      openInDefaultBrowser(url);
    }
  };

  let outBuf = '';
  serverProc.stdout.on('data', chunk => {
    process.stdout.write(chunk);
    if (opened) return;
    outBuf += stripAnsi(chunk.toString('utf8'));
    const viteMatch = outBuf.match(/Local:\s+(https?:\/\/[^\s]+)/);
    const prodMatch = outBuf.match(/running on\s+(https?:\/\/[^\s]+)/i);
    const match = viteMatch || prodMatch;
    if (match) {
      triggerOpen(match[1]);
    }
  });

  serverProc.stderr.on('data', chunk => {
    process.stderr.write(chunk);
  });

  // Fallback readiness check if stdout format ever differs
  const defaultPort = Number(process.env.PORT) || 3000;
  const fallbackUrl = `http://localhost:${defaultPort}`;
  const pollTimer = setInterval(async () => {
    if (opened) {
      clearInterval(pollTimer);
      return;
    }
    if (await probeUrl(fallbackUrl)) {
      clearInterval(pollTimer);
      triggerOpen(fallbackUrl);
    }
  }, 600);

  const shutdown = () => {
    clearInterval(pollTimer);
    if (!serverProc.killed) serverProc.kill();
  };

  process.on('SIGINT', () => {
    shutdown();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    shutdown();
    process.exit(0);
  });

  serverProc.on('exit', code => {
    clearInterval(pollTimer);
    process.exit(code ?? 0);
  });
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
