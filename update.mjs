#!/usr/bin/env node
/**
 * Smart in-place updater for Grammar: Battleships.
 * Downloads the latest GitHub Release (or default branch ZIP) and updates game files
 * WITHOUT reinstalling node_modules (unless dependencies changed) and WITHOUT deleting
 * saved custom Question Decks (server/global-decks.json).
 *
 * Usage:
 *   node update.mjs           # Check & install update if newer release is available
 *   node update.mjs --check   # Check only (prints JSON if --json is also passed)
 *   node update.mjs --force   # Download & apply latest release/branch even if same version
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const REPO = 'AvalonSaberr/Grammar-Battleships';
const API_BASE = `https://api.github.com/repos/${REPO}`;
const REPO_URL = `https://github.com/${REPO}`;
const RELEASES_URL = REPO_URL;

const PRESERVE_TOP = new Set(['node_modules', '.git']);
const PRESERVE_REL = new Set(['server/global-decks.json', 'server/custom-decks.json']);

export function getLocalVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    return String(pkg.version || '1.0.0').replace(/^v/i, '');
  } catch {
    return '1.0.0';
  }
}

export function compareVersions(a, b) {
  const pa = String(a || '0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

async function fetchJson(url, timeoutMs = 4500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'Grammar-Battleships-Updater'
      }
    });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: await res.json() };
  } catch (err) {
    return { ok: false, status: 0, error: err.message, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function parseReleaseData(data, currentVersion) {
  const tag = String(data.tag_name || '').trim();
  const latestVersion = tag.replace(/^v/i, '') || currentVersion;
  const assets = Array.isArray(data.assets) ? data.assets : [];
  const zipAsset = assets.find(a => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.zip') && a.browser_download_url);
  const downloadUrl = zipAsset ? zipAsset.browser_download_url : data.zipball_url;
  const updateAvailable = compareVersions(latestVersion, currentVersion) > 0;
  return {
    ok: true,
    source: 'release',
    currentVersion,
    latestVersion,
    tag: tag || `v${latestVersion}`,
    updateAvailable,
    downloadUrl,
    releaseUrl: data.html_url || RELEASES_URL,
    releaseName: data.name || tag || `v${latestVersion}`,
    releaseNotes: typeof data.body === 'string' ? data.body.trim().slice(0, 1200) : '',
    publishedAt: data.published_at || null
  };
}

export async function checkForUpdate({ timeoutMs = 4500 } = {}) {
  const currentVersion = getLocalVersion();
  const rel = await fetchJson(`${API_BASE}/releases/latest`, timeoutMs);

  if (rel.ok && rel.data) {
    return parseReleaseData(rel.data, currentVersion);
  }

  // Fallback 1: check /releases (catches pre-releases if /releases/latest returned 404)
  if (rel.status === 404) {
    const list = await fetchJson(`${API_BASE}/releases?per_page=1`, timeoutMs);
    if (list.ok && Array.isArray(list.data) && list.data.length > 0) {
      return parseReleaseData(list.data[0], currentVersion);
    }

    // Fallback 2: check repository default branch & remote package.json version
    const repo = await fetchJson(API_BASE, timeoutMs);
    if (repo.ok && repo.data) {
      const branch = repo.data.default_branch || 'main';
      let latestVersion = currentVersion;
      const remotePkg = await fetchJson(`https://raw.githubusercontent.com/${REPO}/${encodeURIComponent(branch)}/package.json`, timeoutMs);
      if (remotePkg.ok && remotePkg.data && remotePkg.data.version) {
        latestVersion = String(remotePkg.data.version).replace(/^v/i, '');
      }
      return {
        ok: true,
        source: 'branch',
        currentVersion,
        latestVersion,
        tag: branch,
        updateAvailable: compareVersions(latestVersion, currentVersion) > 0,
        downloadUrl: `${REPO_URL}/archive/refs/heads/${encodeURIComponent(branch)}.zip`,
        releaseUrl: RELEASES_URL,
        releaseName: `Latest (${branch} branch)`,
        releaseNotes: ''
      };
    }

    return {
      ok: false,
      repoNotFound: true,
      currentVersion,
      latestVersion: null,
      updateAvailable: false,
      releaseUrl: RELEASES_URL,
      error: 'Repository or release not public yet on GitHub.'
    };
  }

  return {
    ok: false,
    currentVersion,
    latestVersion: null,
    updateAvailable: false,
    releaseUrl: RELEASES_URL,
    error: rel.error || `GitHub returned HTTP ${rel.status}`
  };
}

function readDepsSig(pkgPath) {
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return JSON.stringify({
      dependencies: pkg.dependencies || {},
      devDependencies: pkg.devDependencies || {}
    });
  } catch {
    return '';
  }
}

function findGameRoot(dir, depth = 0) {
  if (fs.existsSync(path.join(dir, 'package.json')) && fs.existsSync(path.join(dir, 'index.html'))) {
    return dir;
  }
  if (depth >= 2) return null;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    if (e.isDirectory() && !e.name.startsWith('__MACOSX')) {
      const found = findGameRoot(path.join(dir, e.name), depth + 1);
      if (found) return found;
    }
  }
  return null;
}

function extractZip(zipPath, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  if (process.platform === 'win32') {
    execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-ExecutionPolicy', 'Bypass',
        '-Command',
        'Expand-Archive -LiteralPath $env:GB_ZIP -DestinationPath $env:GB_DEST -Force'
      ],
      { env: { ...process.env, GB_ZIP: zipPath, GB_DEST: destDir }, stdio: 'pipe' }
    );
  } else {
    execFileSync('unzip', ['-q', '-o', zipPath, '-d', destDir], { stdio: 'pipe' });
  }
}

function copyTree(srcDir, destDir, relBase = '') {
  let count = 0;
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const e of entries) {
    const rel = relBase ? `${relBase}/${e.name}` : e.name;
    if (!relBase && PRESERVE_TOP.has(e.name)) continue;
    if (PRESERVE_REL.has(rel)) continue;

    const srcPath = path.join(srcDir, e.name);
    const dstPath = path.join(destDir, e.name);
    if (e.isDirectory()) {
      fs.mkdirSync(dstPath, { recursive: true });
      count += copyTree(srcPath, dstPath, rel);
    } else if (e.isFile()) {
      fs.mkdirSync(path.dirname(dstPath), { recursive: true });
      fs.copyFileSync(srcPath, dstPath);
      count++;
    }
  }
  return count;
}

export async function performUpdate({ force = false, log = console.log } = {}) {
  log('Checking GitHub for the latest version of Grammar: Battleships...');
  const info = await checkForUpdate({ timeoutMs: 8000 });
  if (!info.ok) {
    return { ok: false, error: `Could not reach GitHub (${info.error || 'network error'}).` };
  }

  if (!info.updateAvailable && !force) {
    log(`You are already on the latest version (v${info.currentVersion}).`);
    return {
      ok: true,
      updated: false,
      currentVersion: info.currentVersion,
      latestVersion: info.latestVersion,
      message: info.source === 'branch'
        ? `No tagged release yet (current v${info.currentVersion}). Run with --force to sync the latest files.`
        : `Already up to date (v${info.currentVersion}).`
    };
  }

  if (!info.downloadUrl) {
    return { ok: false, error: 'No downloadable ZIP found on GitHub.' };
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-update-'));
  const zipPath = path.join(tmpDir, 'update.zip');
  const extractDir = path.join(tmpDir, 'extracted');

  try {
    log(`Downloading ${info.releaseName}...`);
    const res = await fetch(info.downloadUrl, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Grammar-Battleships-Updater' }
    });
    if (!res.ok) {
      throw new Error(`Download failed (HTTP ${res.status})`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(zipPath, buf);

    log('Extracting update package...');
    extractZip(zipPath, extractDir);

    const srcRoot = findGameRoot(extractDir);
    if (!srcRoot) {
      throw new Error('Downloaded ZIP does not contain a valid Grammar: Battleships installation.');
    }

    const oldDeps = readDepsSig(path.join(ROOT, 'package.json'));
    const newDeps = readDepsSig(path.join(srcRoot, 'package.json'));

    log('Applying updated files (preserving node_modules and your Question Decks)...');
    const filesCopied = copyTree(srcRoot, ROOT);

    let depsReinstalled = false;
    if (!fs.existsSync(path.join(ROOT, 'node_modules')) || oldDeps !== newDeps) {
      log('Dependencies changed — syncing npm packages...');
      const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
      const r = spawnSync(npmCmd, ['install'], { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
      if (r.status !== 0) {
        throw new Error('npm install failed after updating.');
      }
      depsReinstalled = true;
    } else {
      log('Dependencies unchanged — skipped reinstalling node_modules!');
    }

    const newVersion = getLocalVersion();
    log(`Update complete! Now running v${newVersion} (${filesCopied} files updated).`);
    return {
      ok: true,
      updated: true,
      previousVersion: info.currentVersion,
      currentVersion: newVersion,
      filesCopied,
      depsReinstalled,
      message: `Updated to v${newVersion} (${filesCopied} files updated; ${depsReinstalled ? 'packages synced' : 'no reinstall needed'}).`
    };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

// CLI entrypoint
const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  const args = new Set(process.argv.slice(2));
  const checkOnly = args.has('--check');
  const force = args.has('--force');
  const asJson = args.has('--json');

  if (checkOnly) {
    const info = await checkForUpdate();
    if (asJson) {
      console.log(JSON.stringify(info, null, 2));
    } else if (!info.ok) {
      console.log(`Could not check for updates: ${info.error}`);
    } else if (info.updateAvailable) {
      console.log(`Update available: v${info.latestVersion} (current: v${info.currentVersion})`);
      console.log(`Release: ${info.releaseUrl}`);
    } else {
      console.log(`Up to date (v${info.currentVersion}).`);
    }
    process.exit(info.ok ? 0 : 1);
  } else {
    const res = await performUpdate({ force });
    if (asJson) console.log(JSON.stringify(res, null, 2));
    else if (!res.ok) console.error('Update failed:', res.error);
    process.exit(res.ok ? 0 : 1);
  }
}
