/**
 * Build-time static SVG asset generator & HTML bundler.
 * Emits separate .svg layer files in ./assets/ and references them via <img>
 * in index.html.
 */
import fs from 'node:fs';
import path from 'node:path';
import { bakeVariantAssets } from './src/svgBake.js';
import { CONFIG } from './src/config.js';

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const SRC = path.join(ROOT, 'src');
const DOCS_DIR = path.join(ROOT, 'docs');
const ASSETS = path.join(DOCS_DIR, 'assets');
const OUT = path.join(DOCS_DIR, 'index.html');

fs.mkdirSync(ASSETS, { recursive: true });

const desktop = bakeVariantAssets(false);
const mobile = bakeVariantAssets(true);

for (const [filename, svg] of Object.entries({ ...desktop.files, ...mobile.files })) {
  fs.writeFileSync(path.join(ASSETS, filename), svg, 'utf8');
}

const template = fs.readFileSync(path.join(SRC, 'template.html'), 'utf8');
const css = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8').trim();
let mainJs = fs.readFileSync(path.join(SRC, 'main.js'), 'utf8').trim();

mainJs = mainJs
  .replace(
    /const PARALLAX = \{[\s\S]*?\};/,
    `const PARALLAX = {\n  sub: ${CONFIG.parallax.substrate},\n  m1: ${CONFIG.parallax.m1},\n  m2: ${CONFIG.parallax.m2},\n  m3: ${CONFIG.parallax.m3},\n};`
  )
  .replace(
    /const LAYOUTS = \{[\s\S]*?\};/,
    `const LAYOUTS = {\n  d: { vbW: ${desktop.vbW}, vbH: ${desktop.vbH}, bx: ${desktop.bx}, by: ${desktop.by}, bw: ${desktop.bw}, bh: ${desktop.bh} },\n  m: { vbW: ${mobile.vbW}, vbH: ${mobile.vbH}, bx: ${mobile.bx}, by: ${mobile.by}, bw: ${mobile.bw}, bh: ${mobile.bh} },\n};`
  )
  .replace(/window\.innerWidth < \d+/, `window.innerWidth < ${CONFIG.mobileBreakpoint}`);

const indentedJs = mainJs
  .split('\n')
  .map((l) => (l.length ? '  ' + l : ''))
  .join('\n');

const output = template
  .replace('/*__STYLES__*/', css)
  .replace('/*__SCRIPTS__*/', indentedJs)
  .replace('__CLIP_M2_D__', desktop.clipM2D)
  .replace('__CLIP_M3_D__', desktop.clipM3D)
  .replace('__CLIP_M2_M__', mobile.clipM2D)
  .replace('__CLIP_M3_M__', mobile.clipM3D);

fs.writeFileSync(OUT, output, 'utf8');
fs.writeFileSync(path.join(DOCS_DIR, '.nojekyll'), '', 'utf8');
const kb = (Buffer.byteLength(output, 'utf8') / 1024).toFixed(1);
const svgCount = Object.keys(desktop.files).length + Object.keys(mobile.files).length;
console.log(`Built ${OUT} (${kb} KB) + ${svgCount} SVG files in ${ASSETS}`);
