import { CONFIG } from './config.js';
import { extractTopDownBevels, rectsFromPolyline } from './geometry.js';
import { buildCenteredTextRouting } from './glyphs.js';

function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate full-viewport overscanned top-down chip routing in grid units.
 */
export function generateTopDownLayout(isMobile) {
  const vp = isMobile ? CONFIG.viewport.mobile : CONFIG.viewport.desktop;
  const rng = createRng(CONFIG.seed + (isMobile ? 202 : 0));
  const lines = isMobile ? CONFIG.textMobile : CONFIG.textDesktop;

  const S = vp.svgScale;
  const vbGridW = vp.vbW / S;
  const vbGridH = vp.vbH / S;
  const centerX = vbGridW * 0.5;
  const centerY = vbGridH * 0.5;

  const padX = vp.overscanX / S;
  const padY = vp.overscanY / S;
  const minX = -padX;
  const maxX = vbGridW + padX;
  const minY = -padY;
  const maxY = vbGridH + padY;

  const textRouting = buildCenteredTextRouting(lines, centerX, centerY);

  // -------------------------------------------------------------------------
  // M1: Full-bleed Horizontal Cyan Manhattan Buses + Jogs
  // -------------------------------------------------------------------------
  const m1Rects = [];
  const m1HSegs = [];
  const m1Hw = 0.25;
  const m1Pitch = 3.4;

  for (let y = minY + 1.5; y <= maxY - 1.5; y += m1Pitch) {
    let cursor = minX + rng() * 6.0;
    while (cursor < maxX - 4.0) {
      const segLen = 14 + rng() * 30;
      const endX = Math.min(maxX, cursor + segLen);
      if (endX - cursor > 5.0) {
        if (rng() < 0.26 && endX - cursor > 10.0) {
          const midX = cursor + (endX - cursor) * (0.35 + rng() * 0.3);
          const jogY = y + (rng() < 0.5 ? 1.25 : -1.25);
          m1Rects.push(...rectsFromPolyline([[cursor, y], [midX, y], [midX, jogY], [endX, jogY]], m1Hw));
          m1HSegs.push([cursor, midX, y], [midX, endX, jogY]);
        } else {
          m1Rects.push(...rectsFromPolyline([[cursor, y], [endX, y]], m1Hw));
          m1HSegs.push([cursor, endX, y]);
        }
      }
      cursor = endX + 3.2 + rng() * 5.6;
    }
  }

  // -------------------------------------------------------------------------
  // M2: Full-bleed Vertical Silver Manhattan Buses + Jogs
  // -------------------------------------------------------------------------
  const m2Rects = [];
  const m2VSegs = [];
  const m2Hw = 0.29;
  const m2Pitch = 3.8;

  for (let x = minX + 2.0; x <= maxX - 2.0; x += m2Pitch) {
    let cursor = minY + rng() * 5.0;
    while (cursor < maxY - 4.0) {
      const segLen = 12 + rng() * 26;
      const endY = Math.min(maxY, cursor + segLen);
      if (endY - cursor > 4.5) {
        if (rng() < 0.24 && endY - cursor > 9.0) {
          const midY = cursor + (endY - cursor) * (0.35 + rng() * 0.3);
          const jogX = x + (rng() < 0.5 ? 1.3 : -1.3);
          m2Rects.push(...rectsFromPolyline([[x, cursor], [x, midY], [jogX, midY], [jogX, endY]], m2Hw));
          m2VSegs.push([x, cursor, midY], [jogX, midY, endY]);
        } else {
          m2Rects.push(...rectsFromPolyline([[x, cursor], [x, endY]], m2Hw));
          m2VSegs.push([x, cursor, endY]);
        }
      }
      cursor = endY + 3.0 + rng() * 5.0;
    }
  }

  // Sample M1<->M2 crossings for subtle lower vias (fast spatial filter on y)
  const m1m2Vias = [];
  for (let i = 0; i < m1HSegs.length; i++) {
    const [x0, x1, hy] = m1HSegs[i];
    for (let j = 0; j < m2VSegs.length; j++) {
      const [vx, y0, y1] = m2VSegs[j];
      if (vx > x0 + 0.8 && vx < x1 - 0.8 && hy > y0 + 0.8 && hy < y1 - 0.8) {
        if (rng() < 0.10) {
          m1m2Vias.push({ x: vx, y: hy });
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // M3: Hero Text + Subtle Lead-Out Traces & Edge Power Rails
  // -------------------------------------------------------------------------
  const m3Rects = [...textRouting.rects];
  const m3Vias = [...textRouting.vias];
  const leadHw = 0.21;
  const railHw = 0.32;

  const topRailY = textRouting.bounds.y0 - (isMobile ? 11.5 : 12.5);
  const botRailY = textRouting.bounds.y1 + (isMobile ? 11.5 : 12.5);
  const outerTopRailY = topRailY - 3.8;
  const outerBotRailY = botRailY + 3.8;

  // Horizontal M3 power/signal bus rails extending cleanly across the viewport
  m3Rects.push(
    ...rectsFromPolyline([[minX, topRailY], [maxX, topRailY]], railHw),
    ...rectsFromPolyline([[minX, botRailY], [maxX, botRailY]], railHw),
    ...rectsFromPolyline([[minX, outerTopRailY], [maxX, outerTopRailY]], leadHw),
    ...rectsFromPolyline([[minX, outerBotRailY], [maxX, outerBotRailY]], leadHw)
  );

  // Subtle orthogonal lead-out traces from selected glyph vias out to the M3 rails
  textRouting.topAnchors.forEach(([vx, vy], idx) => {
    const targetY = idx % 2 === 0 ? topRailY : outerTopRailY;
    const jogX = vx + (idx % 2 === 0 ? -1.4 : 1.4);
    const midY = vy - 3.2 - (idx % 3) * 1.1;
    m3Rects.push(...rectsFromPolyline([[vx, vy], [vx, midY], [jogX, midY], [jogX, targetY]], leadHw));
    m3Vias.push({ x: jogX, y: targetY });
  });

  textRouting.bottomAnchors.forEach(([vx, vy], idx) => {
    const targetY = idx % 2 === 0 ? botRailY : outerBotRailY;
    const jogX = vx + (idx % 2 === 0 ? 1.4 : -1.4);
    const midY = vy + 3.2 + (idx % 3) * 1.1;
    m3Rects.push(...rectsFromPolyline([[vx, vy], [vx, midY], [jogX, midY], [jogX, targetY]], leadHw));
    m3Vias.push({ x: jogX, y: targetY });
  });

  // Left and right horizontal bus lead-outs from name flanks toward screen edges
  const flankLeftX = textRouting.bounds.x0;
  const flankRightX = textRouting.bounds.x1;
  const flankMidY = centerY;
  m3Rects.push(
    ...rectsFromPolyline([[minX, flankMidY - 2.2], [flankLeftX - 4.5, flankMidY - 2.2]], leadHw),
    ...rectsFromPolyline([[minX, flankMidY + 2.2], [flankLeftX - 6.5, flankMidY + 2.2]], leadHw),
    ...rectsFromPolyline([[flankRightX + 4.5, flankMidY - 2.2], [maxX, flankMidY - 2.2]], leadHw),
    ...rectsFromPolyline([[flankRightX + 6.5, flankMidY + 2.2], [maxX, flankMidY + 2.2]], leadHw)
  );
  m3Vias.push(
    { x: flankLeftX - 4.5, y: flankMidY - 2.2 },
    { x: flankLeftX - 6.5, y: flankMidY + 2.2 },
    { x: flankRightX + 4.5, y: flankMidY - 2.2 },
    { x: flankRightX + 6.5, y: flankMidY + 2.2 }
  );

  // Deduplicate M3 vias
  const uniqueM3Vias = [];
  const seen = new Set();
  for (const v of m3Vias) {
    const k = `${v.x.toFixed(2)},${v.y.toFixed(2)}`;
    if (!seen.has(k)) {
      seen.add(k);
      uniqueM3Vias.push(v);
    }
  }

  return {
    vp,
    bounds: { minX, maxX, minY, maxY },
    m1Rects,
    m2Rects,
    m3: extractTopDownBevels(m3Rects),
    m1m2Vias,
    m3Vias: uniqueM3Vias,
  };
}
