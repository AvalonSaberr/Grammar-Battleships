#!/usr/bin/env node
/**
 * Creates a Desktop shortcut for Grammar: Battleships after installation.
 * Runs automatically on `npm install` (postinstall) and first-time `start.bat` / `start.sh` setup,
 * or manually anytime via `npm run shortcut`.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const MARKER_PATH = path.join(ROOT, 'node_modules', '.gb-shortcut');
const ARGS = new Set(process.argv.slice(2));
const SILENT = ARGS.has('--silent');
const DRY_RUN = ARGS.has('--dry-run');
const ONCE = ARGS.has('--once');

function markCreated() {
  try {
    if (fs.existsSync(path.join(ROOT, 'node_modules'))) {
      fs.writeFileSync(MARKER_PATH, new Date().toISOString() + '\n', 'utf8');
    }
  } catch {}
}

function createWindowsShortcut() {
  const target = path.join(ROOT, 'start.bat');
  const icoPath = path.join(ROOT, 'public', 'icon.ico');
  const icon = fs.existsSync(icoPath) ? `${icoPath},0` : '%SystemRoot%\\System32\\SHELL32.dll,14';

  const psScript = `
$desktop = [Environment]::GetFolderPath('Desktop')
if (-not $desktop -or -not (Test-Path $desktop)) { exit 0 }
$lnkPath = Join-Path $desktop 'Grammar Battleships.lnk'
if ($env:GB_DRY_RUN -eq '1') {
  Write-Output "DRY_RUN:$lnkPath"
  exit 0
}
$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($lnkPath)
$sc.TargetPath = $env:GB_TARGET
$sc.WorkingDirectory = $env:GB_ROOT
$sc.IconLocation = $env:GB_ICON
$sc.Description = 'Launch Grammar: Battleships (App Window or Web Browser)'
$sc.Save()
Write-Output "CREATED:$lnkPath"
`;

  const out = execFileSync(
    'powershell',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
    {
      env: {
        ...process.env,
        GB_ROOT: ROOT,
        GB_TARGET: target,
        GB_ICON: icon,
        GB_DRY_RUN: DRY_RUN ? '1' : '0'
      },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', SILENT ? 'ignore' : 'pipe']
    }
  ).trim();

  if (out.startsWith('CREATED:')) {
    markCreated();
    console.log(`Desktop shortcut created: ${out.slice('CREATED:'.length)}`);
  } else if (out.startsWith('DRY_RUN:')) {
    console.log(`[dry-run] Would create shortcut: ${out.slice('DRY_RUN:'.length)} -> ${target} (icon: ${icon})`);
  }
}

function createMacShortcut() {
  const desktop = path.join(os.homedir(), 'Desktop');
  if (!fs.existsSync(desktop)) return;
  const dest = path.join(desktop, 'Grammar Battleships.command');
  const startSh = path.join(ROOT, 'start.sh');
  if (DRY_RUN) {
    console.log(`[dry-run] Would create shortcut: ${dest} -> ${startSh}`);
    return;
  }
  const safeRoot = ROOT.replace(/(["\\$`])/g, '\\$1');
  const content = `#!/usr/bin/env bash\ncd "${safeRoot}" || exit 1\nexec ./start.sh\n`;
  fs.writeFileSync(dest, content, { mode: 0o755 });
  markCreated();
  console.log(`Desktop shortcut created: ${dest}`);
}

function createLinuxShortcut() {
  const desktop = path.join(os.homedir(), 'Desktop');
  if (!fs.existsSync(desktop)) return;
  const dest = path.join(desktop, 'grammar-battleships.desktop');
  const startSh = path.join(ROOT, 'start.sh');
  const iconSvg = path.join(ROOT, 'public', 'icon.svg');
  if (DRY_RUN) {
    console.log(`[dry-run] Would create shortcut: ${dest} -> ${startSh}`);
    return;
  }
  const content = [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Grammar: Battleships',
    'Comment=Online multiplayer Parts of Speech Battleships game',
    `Path=${ROOT}`,
    `Exec="${startSh}"`,
    `Icon=${iconSvg}`,
    'Terminal=true',
    'Categories=Game;Education;'
  ].join('\n') + '\n';
  fs.writeFileSync(dest, content, { mode: 0o755 });
  markCreated();
  console.log(`Desktop shortcut created: ${dest}`);
}

try {
  // Skip on CI / headless cloud deploys
  if (process.env.CI || process.env.RENDER || process.env.RAILWAY_ENVIRONMENT || process.env.FLY_APP_NAME) {
    process.exit(0);
  }
  if (ONCE && !DRY_RUN && fs.existsSync(MARKER_PATH)) {
    process.exit(0);
  }
  if (process.platform === 'win32') createWindowsShortcut();
  else if (process.platform === 'darwin') createMacShortcut();
  else createLinuxShortcut();
} catch (err) {
  if (!SILENT) {
    console.warn('Could not create desktop shortcut:', err.message);
  }
  process.exit(0);
}
