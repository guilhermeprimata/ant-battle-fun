import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

/** Gera icones PWA (192, 512, maskable e favicon.svg) a partir de arte procedural vetorial da Rainha Formiga. */
function buildAntSvg(maskable = false): string {
  const pad = maskable ? 76 : 24;
  const s = 512 - pad * 2;
  const cx = 256;
  const cy = 266;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#5a9e3b"/>
      <stop offset="100%" stop-color="#224518"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="${maskable ? 0 : 96}" fill="url(#bg)"/>
  <circle cx="${cx}" cy="${cy}" r="${s * 0.44}" fill="#1b3413" opacity="0.35"/>
  <!-- antenas -->
  <path d="M225 182 Q192 128 158 140" fill="none" stroke="#1e130c" stroke-width="12" stroke-linecap="round"/>
  <path d="M287 182 Q320 128 354 140" fill="none" stroke="#1e130c" stroke-width="12" stroke-linecap="round"/>
  <!-- pernas -->
  <g stroke="#1e130c" stroke-width="14" stroke-linecap="round">
    <line x1="205" y1="265" x2="132" y2="235"/>
    <line x1="200" y1="295" x2="122" y2="305"/>
    <line x1="210" y1="330" x2="145" y2="375"/>
    <line x1="307" y1="265" x2="380" y2="235"/>
    <line x1="312" y1="295" x2="390" y2="305"/>
    <line x1="302" y1="330" x2="367" y2="375"/>
  </g>
  <!-- abdomen -->
  <ellipse cx="256" cy="356" rx="68" ry="58" fill="#8f2418" stroke="#1e130c" stroke-width="12"/>
  <ellipse cx="242" cy="340" rx="22" ry="12" fill="#d94e34" opacity="0.45"/>
  <!-- torax -->
  <ellipse cx="256" cy="282" rx="44" ry="38" fill="#b5301f" stroke="#1e130c" stroke-width="12"/>
  <!-- cabeca -->
  <circle cx="256" cy="206" r="56" fill="#c93b27" stroke="#1e130c" stroke-width="12"/>
  <!-- coroa da Rainha -->
  <polygon points="210,164 222,118 242,146 256,108 270,146 290,118 302,164" fill="#ffd23f" stroke="#1e130c" stroke-width="10" stroke-linejoin="round"/>
  <!-- olhos expressivos -->
  <circle cx="234" cy="204" r="17" fill="#ffffff" stroke="#1e130c" stroke-width="6"/>
  <circle cx="278" cy="204" r="17" fill="#ffffff" stroke="#1e130c" stroke-width="6"/>
  <circle cx="238" cy="204" r="8" fill="#1e130c"/>
  <circle cx="274" cy="204" r="8" fill="#1e130c"/>
  <circle cx="241" cy="200" r="3" fill="#ffffff"/>
  <circle cx="277" cy="200" r="3" fill="#ffffff"/>
  <!-- sorriso -->
  <path d="M236 232 Q256 248 276 232" fill="none" stroke="#1e130c" stroke-width="7" stroke-linecap="round"/>
</svg>`;
}

async function main(): Promise<void> {
  const pub = path.resolve('public');
  fs.mkdirSync(pub, { recursive: true });
  const svgStd = buildAntSvg(false);
  const svgMask = buildAntSvg(true);
  fs.writeFileSync(path.join(pub, 'favicon.svg'), svgStd, 'utf8');

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const renderPng = async (svg: string, size: number, outFile: string) => {
      await page.setViewportSize({ width: size, height: size });
      await page.setContent(`<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;background:transparent">${svg.replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
      await page.screenshot({ path: path.join(pub, outFile), omitBackground: true });
    };
    await renderPng(svgStd, 192, 'icon-192.png');
    await renderPng(svgStd, 512, 'icon-512.png');
    await renderPng(svgMask, 512, 'icon-maskable.png');
  } finally {
    await browser.close();
  }
  console.log('PWA icons generated in public/.');
}

void main();
