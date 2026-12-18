/**
 * Test C: Floating-point Canvas 2D compositing of standalone .svg layer files
 *  - Decodes ./assets/*.svg into dpr-scaled offscreen canvases on load/resize
 *  - Composites layers via drawImage() for smooth bilinear subpixel X/Y motion
 *  - Applies clipped metallic shine to M2 & M3 via a localized scratch buffer
 *  - Stops rAF completely when settled (0% idle CPU/GPU)
 */
const PARALLAX = {
  sub: 0.0,
  m1: 8.0,
  m2: 18.0,
  m3: 34.0,
};

const LAYOUTS = {
  d: { vbW: 1400, vbH: 840, bx: -720, by: -600, bw: 2840, bh: 2040 },
  m: { vbW: 720, vbH: 1100, bx: -550, by: -600, bw: 1820, bh: 2300 },
};

const canvas = document.getElementById('die-canvas');
const ctx = canvas.getContext('2d');

let winW = window.innerWidth;
let winH = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2.5);
let activeTag = winW < 760 ? 'm' : 'd';

const MAX_PAD = 44; // CSS px slack around viewport for max parallax amplitude
const BEAM_SIZE = 580;
const BEAM_HALF = BEAM_SIZE * 0.5;

// Offscreen layer caches & shine scratch buffer
const layerKeys = ['sub', 'm1', 'm2', 'm3'];
const svgCache = { d: {}, m: {} };
const offscreen = {};
for (const k of layerKeys) {
  const c = document.createElement('canvas');
  offscreen[k] = { canvas: c, ctx: c.getContext('2d'), ready: false };
}

const shineScratch = document.createElement('canvas');
const shineCtx = shineScratch.getContext('2d');

let targetNx = 0;
let targetNy = 0;
let curNx = 0;
let curNy = 0;
let spotAlpha = 0.55;
let targetSpotAlpha = 0.55;
let rafId = 0;
let lastTime = 0;
let needsRedraw = false;

function loadSvgImages(tag, onReady) {
  let loaded = 0;
  for (const k of layerKeys) {
    if (svgCache[tag][k]) {
      if (svgCache[tag][k].complete) loaded++;
      continue;
    }
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (tag === activeTag) {
        bakeOffscreenLayers();
        drawFrame();
      }
      if (onReady) onReady();
    };
    img.src = `./assets/${k}-${tag}.svg`;
    svgCache[tag][k] = img;
  }
  if (loaded === layerKeys.length) {
    bakeOffscreenLayers();
  }
}

function bakeOffscreenLayers() {
  const L = LAYOUTS[activeTag];
  const scale = Math.min(winW / L.vbW, winH / L.vbH);
  const tx = (winW - L.vbW * scale) * 0.5;
  const ty = (winH - L.vbH * scale) * 0.5;

  const imgLeft = tx + L.bx * scale;
  const imgTop = ty + L.by * scale;
  const imgW = L.bw * scale;
  const imgH = L.bh * scale;

  const bufW = Math.round((winW + MAX_PAD * 2) * dpr);
  const bufH = Math.round((winH + MAX_PAD * 2) * dpr);

  for (const k of layerKeys) {
    const img = svgCache[activeTag][k];
    const entry = offscreen[k];
    if (!img || !img.complete || img.naturalWidth === 0) {
      entry.ready = false;
      continue;
    }
    if (entry.canvas.width !== bufW || entry.canvas.height !== bufH) {
      entry.canvas.width = bufW;
      entry.canvas.height = bufH;
    }
    const cctx = entry.ctx;
    cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cctx.clearRect(0, 0, winW + MAX_PAD * 2, winH + MAX_PAD * 2);
    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'high';
    cctx.drawImage(img, imgLeft + MAX_PAD, imgTop + MAX_PAD, imgW, imgH);
    entry.ready = true;
  }
}

function drawClippedShine(layerEntry, offsetX, offsetY, spotX, spotY, isGold) {
  if (!layerEntry.ready) return;
  const sDev = Math.round(BEAM_SIZE * dpr);
  if (shineScratch.width !== sDev || shineScratch.height !== sDev) {
    shineScratch.width = sDev;
    shineScratch.height = sDev;
  }

  const leftCss = spotX - BEAM_HALF;
  const topCss = spotY - BEAM_HALF;

  // Src coordinates inside the offscreen layer cache
  const srcX = (leftCss - offsetX + MAX_PAD) * dpr;
  const srcY = (topCss - offsetY + MAX_PAD) * dpr;

  shineCtx.setTransform(1, 0, 0, 1, 0, 0);
  shineCtx.globalCompositeOperation = 'source-over';
  shineCtx.globalAlpha = 1;
  shineCtx.clearRect(0, 0, sDev, sDev);

  // Clamp source rect safely within offscreen buffer
  const maxW = layerEntry.canvas.width;
  const maxH = layerEntry.canvas.height;
  const sx0 = Math.max(0, srcX);
  const sy0 = Math.max(0, srcY);
  const sx1 = Math.min(maxW, srcX + sDev);
  const sy1 = Math.min(maxH, srcY + sDev);
  if (sx1 <= sx0 || sy1 <= sy0) return;

  const dx = sx0 - srcX;
  const dy = sy0 - srcY;
  const dw = sx1 - sx0;
  const dh = sy1 - sy0;

  shineCtx.drawImage(layerEntry.canvas, sx0, sy0, dw, dh, dx, dy, dw, dh);

  // Mask radial specular gradient strictly to non-transparent pixels of this layer
  shineCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  shineCtx.globalCompositeOperation = 'source-in';
  const grad = shineCtx.createRadialGradient(BEAM_HALF, BEAM_HALF, 0, BEAM_HALF, BEAM_HALF, BEAM_HALF * 0.72);
  if (isGold) {
    grad.addColorStop(0, 'rgba(255, 251, 235, 0.75)');
    grad.addColorStop(0.35, 'rgba(254, 240, 138, 0.44)');
    grad.addColorStop(0.7, 'rgba(245, 158, 11, 0.14)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    grad.addColorStop(0, 'rgba(224, 242, 254, 0.34)');
    grad.addColorStop(0.4, 'rgba(103, 232, 249, 0.18)');
    grad.addColorStop(0.75, 'rgba(34, 211, 238, 0.05)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  shineCtx.fillStyle = grad;
  shineCtx.fillRect(0, 0, BEAM_SIZE, BEAM_SIZE);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = spotAlpha;
  ctx.drawImage(shineScratch, 0, 0, sDev, sDev, leftCss, topCss, BEAM_SIZE, BEAM_SIZE);
  ctx.restore();
}

function drawFrame() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, winW, winH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const oxSub = -curNx * PARALLAX.sub;
  const oySub = -curNy * PARALLAX.sub;
  const oxM1 = -curNx * PARALLAX.m1;
  const oyM1 = -curNy * PARALLAX.m1;
  const oxM2 = -curNx * PARALLAX.m2;
  const oyM2 = -curNy * PARALLAX.m2;
  const oxM3 = -curNx * PARALLAX.m3;
  const oyM3 = -curNy * PARALLAX.m3;

  const spotX = (curNx + 0.5) * winW;
  const spotY = (curNy + 0.5) * winH;

  const blit = (entry, ox, oy) => {
    if (!entry.ready) return;
    ctx.drawImage(
      entry.canvas,
      0, 0, entry.canvas.width, entry.canvas.height,
      ox - MAX_PAD, oy - MAX_PAD, winW + MAX_PAD * 2, winH + MAX_PAD * 2
    );
  };

  blit(offscreen.sub, oxSub, oySub);
  blit(offscreen.m1, oxM1, oyM1);
  blit(offscreen.m2, oxM2, oyM2);
  drawClippedShine(offscreen.m2, oxM2, oyM2, spotX, spotY, false);
  blit(offscreen.m3, oxM3, oyM3);
  drawClippedShine(offscreen.m3, oxM3, oyM3, spotX, spotY, true);
}

function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const damp = 1 - Math.pow(1 - 0.16, dt * 60);

  curNx += (targetNx - curNx) * damp;
  curNy += (targetNy - curNy) * damp;
  spotAlpha += (targetSpotAlpha - spotAlpha) * damp;

  const settled =
    Math.abs(targetNx - curNx) < 0.0003 &&
    Math.abs(targetNy - curNy) < 0.0003 &&
    Math.abs(targetSpotAlpha - spotAlpha) < 0.005;

  if (settled) {
    curNx = targetNx;
    curNy = targetNy;
    spotAlpha = targetSpotAlpha;
    drawFrame();
    rafId = 0;
    return;
  }

  drawFrame();
  rafId = requestAnimationFrame(tick);
}

function scheduleEase() {
  if (!rafId) {
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }
}

function resize() {
  winW = window.innerWidth;
  winH = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(winW * dpr);
  canvas.height = Math.round(winH * dpr);
  canvas.style.width = `${winW}px`;
  canvas.style.height = `${winH}px`;

  activeTag = winW < 760 ? 'm' : 'd';
  loadSvgImages(activeTag);
  bakeOffscreenLayers();
  drawFrame();
}

canvas.addEventListener('pointermove', (e) => {
  targetNx = e.clientX / Math.max(1, winW) - 0.5;
  targetNy = e.clientY / Math.max(1, winH) - 0.5;
  targetSpotAlpha = 1.0;
  scheduleEase();
}, { passive: true });

canvas.addEventListener('pointerleave', () => {
  targetNx = 0;
  targetNy = 0;
  targetSpotAlpha = 0.55;
  scheduleEase();
});

window.addEventListener('resize', resize);
resize();
