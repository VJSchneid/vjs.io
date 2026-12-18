/**
 * Fast Canvas 2D Bilinear Compositor for standalone .svg layer files:
 *  - Static Substrate sits in #bg-sub behind the canvas (0 per-frame blit cost)
 *  - M1, M2, and tight-cropped M3 cached at dpr resolution once on load/resize
 *  - Fast identity-transform 3-arg drawImage() with 'low' (bilinear) smoothing
 *  - Pre-baked 1x spotlight sprites eliminate per-frame createRadialGradient()
 *  - Self-stopping rAF lerp sleeps completely at 0% idle CPU/GPU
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

const bgSub = document.getElementById('bg-sub');
const canvas = document.getElementById('die-canvas');
const ctx = canvas.getContext('2d');

let winW = window.innerWidth;
let winH = window.innerHeight;
const MAX_PAD = 40;
const BEAM_SIZE = 390;
const BEAM_HALF = BEAM_SIZE * 0.5;
const LERP_DAMP = 0.34; // Crisp, responsive tracking without floaty input lag

function computeDpr(w, h) {
  const raw = window.devicePixelRatio || 1;
  // Stay within 2048px surface width and ~2.2M px working set for >120fps blits
  const byWidth = 2048 / (w + MAX_PAD * 2);
  const byPixels = Math.sqrt(2200000 / Math.max(1, w * h));
  return Math.max(1.0, Math.min(raw, byWidth, byPixels, 2.0));
}

let dpr = computeDpr(winW, winH);
let activeTag = winW < 760 ? 'm' : 'd';

const layerKeys = ['m1', 'm2', 'm3', 'm3s'];
const rasterKeys = ['m1', 'm2', 'm3'];
const svgCache = { d: {}, m: {} };
const offscreen = {};
for (const k of [...rasterKeys, 'm3Visual']) {
  const c = document.createElement('canvas');
  offscreen[k] = { canvas: c, ctx: c.getContext('2d'), ready: false, devTop: 0, devH: 0 };
}

// Pre-baked 1x radial spotlight sprites + 1x scratch canvas (4x fewer pixels at 2x DPR)
function makeSpotSprite(isGold) {
  const c = document.createElement('canvas');
  c.width = BEAM_SIZE;
  c.height = BEAM_SIZE;
  const sctx = c.getContext('2d');
  const grad = sctx.createRadialGradient(BEAM_HALF, BEAM_HALF, 0, BEAM_HALF, BEAM_HALF, BEAM_HALF);
  if (isGold) {
    grad.addColorStop(0, 'rgba(255, 251, 235, 0.72)');
    grad.addColorStop(0.35, 'rgba(254, 240, 138, 0.40)');
    grad.addColorStop(0.7, 'rgba(245, 158, 11, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    grad.addColorStop(0, 'rgba(224, 242, 254, 0.28)');
    grad.addColorStop(0.4, 'rgba(103, 232, 249, 0.14)');
    grad.addColorStop(0.75, 'rgba(34, 211, 238, 0.04)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, BEAM_SIZE, BEAM_SIZE);
  return c;
}

const spotSpriteGold = makeSpotSprite(true);
const spotSpriteCool = makeSpotSprite(false);
const shineScratch = document.createElement('canvas');
shineScratch.width = BEAM_SIZE;
shineScratch.height = BEAM_SIZE;
const shineCtx = shineScratch.getContext('2d');

let targetNx = 0;
let targetNy = 0;
let curNx = 0;
let curNy = 0;
let spotAlpha = 0.55;
let targetSpotAlpha = 0.55;
let rafId = 0;
let lastTime = 0;

function loadSvgImages(tag) {
  let readyCount = 0;
  for (const k of layerKeys) {
    if (svgCache[tag][k]) {
      if (svgCache[tag][k].complete) readyCount++;
      continue;
    }
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (tag === activeTag) {
        bakeOffscreenLayers();
        drawFrame();
      }
    };
    img.src = `./assets/${k}-${tag}.svg`;
    svgCache[tag][k] = img;
  }
  if (readyCount === layerKeys.length) {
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

  // Position static #bg-sub SVG behind canvas
  bgSub.style.left = `${imgLeft.toFixed(2)}px`;
  bgSub.style.top = `${imgTop.toFixed(2)}px`;
  bgSub.style.width = `${imgW.toFixed(2)}px`;
  bgSub.style.height = `${imgH.toFixed(2)}px`;
  const subSrc = `./assets/sub-${activeTag}.svg`;
  if (!bgSub.getAttribute('src') || bgSub.getAttribute('src') !== subSrc) {
    bgSub.setAttribute('src', subSrc);
  }

  const fullW = Math.round((winW + MAX_PAD * 2) * dpr);
  const fullH = Math.round((winH + MAX_PAD * 2) * dpr);

  // Tight vertical crop around M3 (rail + name + rail occupies central ~62% of viewBox height)
  const m3MinCssY = Math.max(-MAX_PAD, ty + L.vbH * 0.16 * scale - MAX_PAD);
  const m3MaxCssY = Math.min(winH + MAX_PAD, ty + L.vbH * 0.84 * scale + MAX_PAD);
  const m3DevTop = Math.floor(m3MinCssY * dpr);
  const m3DevH = Math.max(2, Math.ceil(m3MaxCssY * dpr) - m3DevTop);

  for (const k of rasterKeys) {
    const img = svgCache[activeTag][k];
    const entry = offscreen[k];
    if (!img || !img.complete || img.naturalWidth === 0) {
      entry.ready = false;
      continue;
    }

    const isM3 = k === 'm3';
    const bufW = fullW;
    const bufH = isM3 ? m3DevH : fullH;
    const devTop = isM3 ? m3DevTop : Math.round(-MAX_PAD * dpr);

    if (entry.canvas.width !== bufW || entry.canvas.height !== bufH) {
      entry.canvas.width = bufW;
      entry.canvas.height = bufH;
    }

    entry.devTop = devTop;
    entry.devH = bufH;

    const cctx = entry.ctx;
    cctx.setTransform(1, 0, 0, 1, 0, 0);
    cctx.clearRect(0, 0, bufW, bufH);
    cctx.setTransform(dpr, 0, 0, dpr, MAX_PAD * dpr, -devTop);
    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = 'low';
    cctx.drawImage(img, imgLeft, imgTop, imgW, imgH);
    entry.ready = true;
  }

  // Bake M3 shadows + metal into offscreen.m3Visual (1 blit/frame, keeps m3 metal-only for shine masking)
  const m3sImg = svgCache[activeTag].m3s;
  const m3Vis = offscreen.m3Visual;
  if (offscreen.m3.ready && m3sImg && m3sImg.complete && m3sImg.naturalWidth > 0) {
    if (m3Vis.canvas.width !== fullW || m3Vis.canvas.height !== m3DevH) {
      m3Vis.canvas.width = fullW;
      m3Vis.canvas.height = m3DevH;
    }
    m3Vis.devTop = m3DevTop;
    m3Vis.devH = m3DevH;
    const vctx = m3Vis.ctx;
    vctx.setTransform(1, 0, 0, 1, 0, 0);
    vctx.clearRect(0, 0, fullW, m3DevH);
    vctx.setTransform(dpr, 0, 0, dpr, MAX_PAD * dpr, -m3DevTop);
    vctx.imageSmoothingEnabled = true;
    vctx.imageSmoothingQuality = 'low';
    vctx.drawImage(m3sImg, imgLeft, imgTop, imgW, imgH);
    vctx.setTransform(1, 0, 0, 1, 0, 0);
    vctx.drawImage(offscreen.m3.canvas, 0, 0);
    m3Vis.ready = true;
  } else {
    m3Vis.ready = false;
  }
}

function drawClippedShine(entry, oxCss, oyCss, spotX, spotY, sprite) {
  if (!entry.ready) return;

  const leftCss = spotX - BEAM_HALF;
  const topCss = spotY - BEAM_HALF;

  const layerLeftCss = oxCss - MAX_PAD;
  const layerTopCss = oyCss + entry.devTop / dpr;

  const srcX = (leftCss - layerLeftCss) * dpr;
  const srcY = (topCss - layerTopCss) * dpr;
  const srcSpan = BEAM_SIZE * dpr;

  const sx0 = Math.max(0, srcX);
  const sy0 = Math.max(0, srcY);
  const sx1 = Math.min(entry.canvas.width, srcX + srcSpan);
  const sy1 = Math.min(entry.canvas.height, srcY + srcSpan);
  if (sx1 <= sx0 || sy1 <= sy0) return;

  const dx = (sx0 - srcX) / dpr;
  const dy = (sy0 - srcY) / dpr;
  const dw = (sx1 - sx0) / dpr;
  const dh = (sy1 - sy0) / dpr;

  shineCtx.globalCompositeOperation = 'source-over';
  shineCtx.clearRect(0, 0, BEAM_SIZE, BEAM_SIZE);
  shineCtx.imageSmoothingEnabled = true;
  shineCtx.imageSmoothingQuality = 'low';
  shineCtx.drawImage(entry.canvas, sx0, sy0, sx1 - sx0, sy1 - sy0, dx, dy, dw, dh);

  shineCtx.globalCompositeOperation = 'source-in';
  shineCtx.drawImage(sprite, 0, 0);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = spotAlpha;
  ctx.drawImage(shineScratch, 0, 0, BEAM_SIZE, BEAM_SIZE, leftCss * dpr, topCss * dpr, srcSpan, srcSpan);
  ctx.restore();
}

function drawFrame() {
  // Identity device-pixel transform enables fastest 3-arg drawImage() path
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'low';

  const oxM1 = -curNx * PARALLAX.m1;
  const oyM1 = -curNy * PARALLAX.m1;
  const oxM2 = -curNx * PARALLAX.m2;
  const oyM2 = -curNy * PARALLAX.m2;
  const oxM3 = -curNx * PARALLAX.m3;
  const oyM3 = -curNy * PARALLAX.m3;

  const padDev = MAX_PAD * dpr;
  if (offscreen.m1.ready) {
    ctx.drawImage(offscreen.m1.canvas, oxM1 * dpr - padDev, oyM1 * dpr + offscreen.m1.devTop);
  }
  if (offscreen.m2.ready) {
    ctx.drawImage(offscreen.m2.canvas, oxM2 * dpr - padDev, oyM2 * dpr + offscreen.m2.devTop);
  }

  const spotX = (curNx + 0.5) * winW;
  const spotY = (curNy + 0.5) * winH;
  drawClippedShine(offscreen.m2, oxM2, oyM2, spotX, spotY, spotSpriteCool);

  const m3Layer = offscreen.m3Visual.ready ? offscreen.m3Visual : offscreen.m3;
  if (m3Layer.ready) {
    ctx.drawImage(m3Layer.canvas, oxM3 * dpr - padDev, oyM3 * dpr + m3Layer.devTop);
  }
  drawClippedShine(offscreen.m3, oxM3, oyM3, spotX, spotY, spotSpriteGold);
}

function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const damp = 1 - Math.pow(1 - LERP_DAMP, dt * 60);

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
  dpr = computeDpr(winW, winH);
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
  if (gyroActive && e.pointerType !== 'mouse') return;
  if (e.pointerType === 'mouse') gyroActive = false;
  targetNx = e.clientX / Math.max(1, winW) - 0.5;
  targetNy = e.clientY / Math.max(1, winH) - 0.5;
  targetSpotAlpha = 1.0;
  scheduleEase();
}, { passive: true });

canvas.addEventListener('pointerleave', (e) => {
  if (gyroActive && e.pointerType !== 'mouse') return;
  targetNx = 0;
  targetNy = 0;
  targetSpotAlpha = 0.55;
  scheduleEase();
});

// Mobile gyroscope tilt parallax (relative resting angle + deadband for 0% idle load)
let gyroActive = false;
let baseBeta = null;
let baseGamma = null;
const TILT_MAX_DEG = 25;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function wrapDeltaDeg(delta) {
  return ((delta + 540) % 360) - 180;
}

function onDeviceOrientation(e) {
  if (e.beta == null || e.gamma == null) return;
  if (baseBeta === null) {
    baseBeta = e.beta;
    baseGamma = e.gamma;
  }

  let dx = e.gamma - baseGamma;
  let dy = wrapDeltaDeg(e.beta - baseBeta);
  const angle = (screen.orientation && screen.orientation.angle) || 0;
  if (angle === 90) [dx, dy] = [dy, -dx];
  else if (angle === -90 || angle === 270) [dx, dy] = [-dy, dx];
  else if (angle === 180) { dx = -dx; dy = -dy; }

  const nx = clamp((dx / TILT_MAX_DEG) * 0.5, -0.5, 0.5);
  const ny = clamp((dy / TILT_MAX_DEG) * 0.5, -0.5, 0.5);

  if (Math.hypot(nx - targetNx, ny - targetNy) < 0.005) return;
  targetNx = nx;
  targetNy = ny;
  targetSpotAlpha = 0.85;
  gyroActive = true;
  scheduleEase();
}

function enableGyroListener() {
  window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
}

function initGyro() {
  if (!('DeviceOrientationEvent' in window) || !matchMedia('(pointer: coarse)').matches) return;
  window.addEventListener('orientationchange', () => {
    baseBeta = null;
    baseGamma = null;
  }, { passive: true });

  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    // Try silent permission first (Chromium/Android grants immediately); fall back to first tap (iOS Safari)
    Promise.resolve()
      .then(() => DeviceOrientationEvent.requestPermission())
      .then((res) => {
        if (res === 'granted') {
          enableGyroListener();
          return;
        }
        throw new Error('gesture required');
      })
      .catch(() => {
        window.addEventListener('pointerdown', async () => {
          try {
            if ((await DeviceOrientationEvent.requestPermission()) === 'granted') {
              enableGyroListener();
            }
          } catch {}
        }, { once: true, passive: true });
      });
  } else {
    enableGyroListener();
  }
}

window.addEventListener('resize', resize);
resize();
initGyro();
