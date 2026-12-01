// Génère les icônes PNG à partir des SVG de public/icons (à relancer après une
// modification d'un SVG) : node scripts/generate-icons.mjs
// Chrome headless (jamais Edge), profil jetable, fond transparent. Chrome impose une
// largeur de fenêtre minimale : le SVG est placé en haut à gauche, la capture le cadre.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ICONS = resolve('public/icons');

const outputs = [
  { svg: 'icon.svg', png: 'icon-192.png', size: 192 },
  { svg: 'icon.svg', png: 'icon-512.png', size: 512 },
  { svg: 'icon-maskable.svg', png: 'icon-maskable-512.png', size: 512 },
  { svg: 'badge.svg', png: 'badge-96.png', size: 96 },
  // iOS arrondit lui-même et remplit de noir la transparence : icône pleine, sans coins
  { svg: 'apple-touch-icon.svg', png: 'apple-touch-icon.png', size: 180 },
];

const work = mkdtempSync(join(tmpdir(), 'icons-'));
try {
  for (const { svg, png, size } of outputs) {
    const markup = readFileSync(join(ICONS, svg), 'utf8');
    const page = join(work, `${png}.html`);
    writeFileSync(
      page,
      `<!doctype html><html><body style="margin:0;background:transparent">` +
        `<img src="data:image/svg+xml;base64,${Buffer.from(markup).toString('base64')}" width="${size}" height="${size}" style="display:block">` +
        `</body></html>`
    );
    execFileSync(CHROME, [
      '--headless=new',
      `--user-data-dir=${join(work, 'profile')}`,
      '--hide-scrollbars',
      '--default-background-color=00000000',
      `--window-size=${size},${size}`,
      `--screenshot=${join(ICONS, png)}`,
      pathToFileURL(page).href,
    ], { stdio: 'ignore' });
    console.log(`${png} (${size} px)`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
