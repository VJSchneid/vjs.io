import { CONFIG } from './config.js';
import { generateTopDownLayout } from './chipGen.js';

function r2(n) {
  return Math.round(n * 100) / 100;
}

function rectsPathD(rects, S, offX = 0, offY = 0) {
  const out = [];
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    const x = r2(r.x0 * S + offX);
    const y = r2(r.y0 * S + offY);
    const w = r2((r.x1 - r.x0) * S);
    const h = r2((r.y1 - r.y0) * S);
    out.push(`M${x} ${y}h${w}v${h}h${-w}Z`);
  }
  return out.join('');
}

function edgesPathD(edges, S) {
  const out = [];
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (e.h) {
      out.push(`M${r2(e.a * S)} ${r2(e.c * S)}h${r2((e.b - e.a) * S)}`);
    } else {
      out.push(`M${r2(e.c * S)} ${r2(e.a * S)}v${r2((e.b - e.a) * S)}`);
    }
  }
  return out.join('');
}

function gradientMarkup(id, stops, x1, y1, x2, y2) {
  const n = stops.length - 1;
  const stopTags = stops
    .map((c, i) => `<stop offset="${n === 0 ? 0 : r2(i / n)}" stop-color="${c}"/>`)
    .join('');
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}">${stopTags}</linearGradient>`;
}

/**
 * Bake standalone .svg layer files + <clipPath> data for desktop (`d`) or mobile (`m`).
 */
export function bakeVariantAssets(isMobile) {
  const tag = isMobile ? 'm' : 'd';
  const layout = generateTopDownLayout(isMobile);
  const { vp, bounds } = layout;
  const S = vp.svgScale;
  const pal = CONFIG.palette;

  const bx = r2(bounds.minX * S);
  const by = r2(bounds.minY * S);
  const bw = r2((bounds.maxX - bounds.minX) * S);
  const bh = r2((bounds.maxY - bounds.minY) * S);
  const fullVb = `${bx} ${by} ${bw} ${bh}`;

  // Layer 0: Substrate
  const minorStep = 3.5;
  const majorStep = 17.5;
  const minorCmds = [];
  const majorCmds = [];
  const fidCmds = [];

  const startGx = Math.floor(bounds.minX / minorStep) * minorStep;
  const startGy = Math.floor(bounds.minY / minorStep) * minorStep;
  for (let x = startGx; x <= bounds.maxX; x += minorStep) {
    const isMajor = Math.abs(Math.round(x / majorStep) * majorStep - x) < 0.05;
    (isMajor ? majorCmds : minorCmds).push(`M${r2(x * S)} ${by}v${bh}`);
  }
  for (let y = startGy; y <= bounds.maxY; y += minorStep) {
    const isMajor = Math.abs(Math.round(y / majorStep) * majorStep - y) < 0.05;
    (isMajor ? majorCmds : minorCmds).push(`M${bx} ${r2(y * S)}h${bw}`);
  }

  for (let x = Math.floor(bounds.minX / majorStep) * majorStep; x <= bounds.maxX; x += majorStep) {
    for (let y = Math.floor(bounds.minY / majorStep) * majorStep; y <= bounds.maxY; y += majorStep) {
      const sx = r2(x * S);
      const sy = r2(y * S);
      fidCmds.push(`M${sx - 5} ${sy}h10M${sx} ${sy - 5}v10`);
    }
  }

  const svgSub = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fullVb}" width="${bw}" height="${bh}">
  <path d="${minorCmds.join('')}" fill="none" stroke="${pal.substrate.grid}" stroke-width="1" vector-effect="non-scaling-stroke"/>
  <path d="${majorCmds.join('')}" fill="none" stroke="${pal.substrate.majorGrid}" stroke-width="1" vector-effect="non-scaling-stroke"/>
  <path d="${fidCmds.join('')}" fill="none" stroke="${pal.substrate.fiducial}" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
</svg>\n`;

  // Layer 1: M1 Horizontal Cyan Buses + M1->M2 Vias + SiO2 Haze
  const m1TopD = rectsPathD(layout.m1Rects, S);
  const m1ShadD = rectsPathD(layout.m1Rects, S, 2.5, 3.5);
  const m1PadD = layout.m1m2Vias
    .map((v) => {
      const hw = 0.38 * S;
      return `M${r2(v.x * S - hw)} ${r2(v.y * S - hw)}h${r2(hw * 2)}v${r2(hw * 2)}h${r2(-hw * 2)}Z`;
    })
    .join('');
  const m1CoreD = layout.m1m2Vias
    .map((v) => {
      const hw = 0.17 * S;
      return `M${r2(v.x * S - hw)} ${r2(v.y * S - hw)}h${r2(hw * 2)}v${r2(hw * 2)}h${r2(-hw * 2)}Z`;
    })
    .join('');

  const svgM1 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fullVb}" width="${bw}" height="${bh}">
  <defs>${gradientMarkup(`g-m1-${tag}`, pal.m1.topStops, 0, 0, vp.vbW, vp.vbH)}</defs>
  <path d="${m1ShadD}" fill="${pal.m1.shadow}" fill-rule="nonzero"/>
  <path d="${m1TopD}" fill="url(#g-m1-${tag})" fill-rule="nonzero"/>
  <path d="${m1PadD}" fill="${pal.via.m1m2Pad}"/>
  <path d="${m1CoreD}" fill="${pal.via.m1m2Core}"/>
</svg>\n`;

  // Layer 2: M2 Vertical Silver Buses + Soft Drop Shadow (pre-dimmed in config so background stays transparent)
  const m2TopD = rectsPathD(layout.m2Rects, S);
  const m2ShadD = rectsPathD(layout.m2Rects, S, 3.5, 4.8);

  const svgM2 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fullVb}" width="${bw}" height="${bh}">
  <defs>${gradientMarkup(`g-m2-${tag}`, pal.m2.topStops, 0, 0, vp.vbW, vp.vbH)}</defs>
  <path d="${m2ShadD}" fill="${pal.m2.shadow}" fill-rule="nonzero"/>
  <path d="${m2TopD}" fill="url(#g-m2-${tag})" fill-rule="nonzero"/>
</svg>\n`;

  // Layer 3: M3 Gold Name + Lead-Out Rails + Via Pads + Drop Shadows
  const m3TopD = rectsPathD(layout.m3.rects, S);
  const m3ShadSoftD = rectsPathD(layout.m3.rects, S, 8.0, 10.5);
  const m3ShadHardD = rectsPathD(layout.m3.rects, S, 4.5, 6.2);

  const collarHw = 0.36 * S;
  const recessHw = 0.25 * S;
  const pinHw = CONFIG.glyph.viaPinHalfWidth * S;
  const viaCollarD = [];
  const viaRecessD = [];
  const viaPinD = [];
  const viaRimD = [];
  for (const v of layout.m3Vias) {
    const vx = r2(v.x * S);
    const vy = r2(v.y * S);
    viaCollarD.push(`M${r2(vx - collarHw)} ${r2(vy - collarHw)}h${r2(collarHw * 2)}v${r2(collarHw * 2)}h${r2(-collarHw * 2)}Z`);
    viaRecessD.push(`M${r2(vx - recessHw)} ${r2(vy - recessHw)}h${r2(recessHw * 2)}v${r2(recessHw * 2)}h${r2(-recessHw * 2)}Z`);
    viaPinD.push(`M${r2(vx - pinHw)} ${r2(vy - pinHw)}h${r2(pinHw * 2)}v${r2(pinHw * 2)}h${r2(-pinHw * 2)}Z`);
    viaRimD.push(`M${r2(vx - pinHw)} ${r2(vy + pinHw)}v${r2(-pinHw * 2)}h${r2(pinHw * 2)}`);
  }

  const svgM3Shad = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fullVb}" width="${bw}" height="${bh}">
  <path d="${m3ShadSoftD}" fill="${pal.m3.shadowSoft}" fill-rule="nonzero"/>
  <path d="${m3ShadHardD}" fill="${pal.m3.shadowHard}" fill-rule="nonzero"/>
</svg>\n`;

  const svgM3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fullVb}" width="${bw}" height="${bh}">
  <defs>${gradientMarkup(`g-m3-${tag}`, pal.m3.topStops, vp.vbW * 0.1, vp.vbH * 0.25, vp.vbW * 0.9, vp.vbH * 0.75)}</defs>
  <path d="${m3TopD}" fill="url(#g-m3-${tag})" fill-rule="nonzero"/>
  <path d="${edgesPathD(layout.m3.topLeftEdges, S)}" fill="none" stroke="${pal.m3.rimTopLeft}" stroke-width="1.2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
  <path d="${edgesPathD(layout.m3.bottomRightEdges, S)}" fill="none" stroke="${pal.m3.rimBottomRight}" stroke-width="1.2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
  <path d="${viaCollarD.join('')}" fill="${pal.via.collar}"/>
  <path d="${viaRecessD.join('')}" fill="${pal.via.recess}"/>
  <path d="${viaPinD.join('')}" fill="${pal.via.pin}"/>
  <path d="${viaRimD.join('')}" fill="none" stroke="${pal.via.pinHighlight}" stroke-width="0.8" vector-effect="non-scaling-stroke"/>
</svg>\n`;

  return {
    vbW: vp.vbW,
    vbH: vp.vbH,
    bx,
    by,
    bw,
    bh,
    files: {
      [`sub-${tag}.svg`]: svgSub,
      [`m1-${tag}.svg`]: svgM1,
      [`m2-${tag}.svg`]: svgM2,
      [`m3-${tag}.svg`]: svgM3,
      [`m3s-${tag}.svg`]: svgM3Shad,
    },
    clipM2D: m2TopD,
    clipM3D: m3TopD,
  };
}
