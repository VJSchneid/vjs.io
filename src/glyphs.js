import { CONFIG } from './config.js';
import { rectsFromPolyline } from './geometry.js';

/**
 * 90-degree Manhattan-routed glyph map on a 4.5x6.8 unit grid.
 * Start and end points of each continuous polyline receive metallic via pads.
 */
export const MANHATTAN_GLYPHS = {
  A: [
    [[0, 6.8], [0, 2.0], [1.1, 2.0], [1.1, 0], [3.4, 0], [3.4, 2.0], [4.5, 2.0], [4.5, 6.8]],
    [[0, 3.8], [4.5, 3.8]],
  ],
  B: [
    [[0, 0], [0, 6.8], [3.4, 6.8], [3.4, 5.7], [4.5, 5.7], [4.5, 4.0], [3.4, 4.0], [3.4, 3.4], [0, 3.4]],
    [[0, 0], [3.4, 0], [3.4, 1.1], [4.5, 1.1], [4.5, 2.8], [3.4, 2.8], [3.4, 3.4]],
  ],
  C: [
    [[4.5, 1.2], [3.4, 1.2], [3.4, 0], [1.1, 0], [1.1, 1.2], [0, 1.2], [0, 5.6], [1.1, 5.6], [1.1, 6.8], [3.4, 6.8], [3.4, 5.6], [4.5, 5.6]],
  ],
  D: [
    [[0, 0], [0, 6.8]],
    [[0, 0], [2.8, 0], [2.8, 1.1], [4.5, 1.1], [4.5, 5.7], [2.8, 5.7], [2.8, 6.8], [0, 6.8]],
  ],
  E: [
    [[4.5, 0], [0, 0], [0, 6.8], [4.5, 6.8]],
    [[0, 3.4], [3.3, 3.4]],
  ],
  F: [
    [[4.5, 0], [0, 0], [0, 6.8]],
    [[0, 3.4], [3.3, 3.4]],
  ],
  G: [
    [[4.5, 1.2], [3.4, 1.2], [3.4, 0], [1.1, 0], [1.1, 1.2], [0, 1.2], [0, 5.6], [1.1, 5.6], [1.1, 6.8], [3.4, 6.8], [3.4, 5.6], [4.5, 5.6], [4.5, 3.6], [2.25, 3.6]],
  ],
  H: [
    [[0, 0], [0, 6.8]],
    [[4.5, 0], [4.5, 6.8]],
    [[0, 3.4], [4.5, 3.4]],
  ],
  I: [
    [[1.1, 0], [3.4, 0]],
    [[2.25, 0], [2.25, 6.8]],
    [[1.1, 6.8], [3.4, 6.8]],
  ],
  J: [
    [[1.2, 0], [4.5, 0], [4.5, 5.6], [3.4, 5.6], [3.4, 6.8], [1.1, 6.8], [1.1, 5.6], [0, 5.6], [0, 4.4]],
  ],
  K: [
    [[0, 0], [0, 6.8]],
    [[4.5, 0], [4.5, 1.7], [2.25, 1.7], [2.25, 3.4], [0, 3.4]],
    [[2.25, 3.4], [2.25, 5.1], [4.5, 5.1], [4.5, 6.8]],
  ],
  L: [
    [[0, 0], [0, 6.8], [4.5, 6.8]],
  ],
  M: [
    [[0, 6.8], [0, 0], [1.2, 0], [1.2, 2.2], [2.25, 2.2], [2.25, 3.8]],
    [[4.5, 6.8], [4.5, 0], [3.3, 0], [3.3, 2.2], [2.25, 2.2], [2.25, 3.8]],
  ],
  N: [
    [[0, 6.8], [0, 0], [1.5, 0], [1.5, 3.4], [3.0, 3.4], [3.0, 6.8], [4.5, 6.8], [4.5, 0]],
  ],
  O: [
    [[2.25, 0], [1.1, 0], [1.1, 1.1], [0, 1.1], [0, 5.7], [1.1, 5.7], [1.1, 6.8], [2.25, 6.8]],
    [[2.25, 0], [3.4, 0], [3.4, 1.1], [4.5, 1.1], [4.5, 5.7], [3.4, 5.7], [3.4, 6.8], [2.25, 6.8]],
  ],
  P: [
    [[0, 6.8], [0, 0], [3.4, 0], [3.4, 1.1], [4.5, 1.1], [4.5, 2.8], [3.4, 2.8], [3.4, 3.8], [0, 3.8]],
  ],
  Q: [
    [[2.25, 0], [1.1, 0], [1.1, 1.1], [0, 1.1], [0, 5.7], [1.1, 5.7], [1.1, 6.8], [2.25, 6.8]],
    [[2.25, 0], [3.4, 0], [3.4, 1.1], [4.5, 1.1], [4.5, 5.7], [3.4, 5.7], [3.4, 6.8], [2.25, 6.8]],
    [[2.8, 4.8], [2.8, 6.0], [4.5, 6.0], [4.5, 7.2]],
  ],
  R: [
    [[0, 6.8], [0, 0], [3.4, 0], [3.4, 1.1], [4.5, 1.1], [4.5, 2.5], [3.4, 2.5], [3.4, 3.5], [0, 3.5]],
    [[2.25, 3.5], [2.25, 5.1], [4.5, 5.1], [4.5, 6.8]],
  ],
  S: [
    [[4.5, 1.1], [3.4, 1.1], [3.4, 0], [1.1, 0], [1.1, 1.1], [0, 1.1], [0, 3.4], [4.5, 3.4], [4.5, 5.7], [3.4, 5.7], [3.4, 6.8], [1.1, 6.8], [1.1, 5.7], [0, 5.7]],
  ],
  T: [
    [[0, 0], [4.5, 0]],
    [[2.25, 0], [2.25, 6.8]],
  ],
  U: [
    [[0, 0], [0, 5.7], [1.1, 5.7], [1.1, 6.8], [3.4, 6.8], [3.4, 5.7], [4.5, 5.7], [4.5, 0]],
  ],
  V: [
    [[0, 0], [0, 3.4], [1.1, 3.4], [1.1, 5.7], [1.7, 5.7], [1.7, 6.8], [2.8, 6.8], [2.8, 5.7], [3.4, 5.7], [3.4, 3.4], [4.5, 3.4], [4.5, 0]],
  ],
  W: [
    [[0, 0], [0, 6.8], [1.2, 6.8], [1.2, 4.4], [2.25, 4.4], [2.25, 3.0]],
    [[2.25, 3.0], [2.25, 4.4], [3.3, 4.4], [3.3, 6.8], [4.5, 6.8], [4.5, 0]],
  ],
  X: [
    [[0, 0], [0, 2.2], [1.7, 2.2], [1.7, 4.6], [0, 4.6], [0, 6.8]],
    [[4.5, 0], [4.5, 2.2], [2.8, 2.2], [2.8, 4.6], [4.5, 4.6], [4.5, 6.8]],
    [[1.7, 3.4], [2.8, 3.4]],
  ],
  Y: [
    [[0, 0], [0, 3.0], [2.25, 3.0], [2.25, 6.8]],
    [[4.5, 0], [4.5, 3.0], [2.25, 3.0]],
  ],
  Z: [
    [[0, 0], [4.5, 0], [4.5, 2.2], [2.25, 2.2], [2.25, 4.6], [0, 4.6], [0, 6.8], [4.5, 6.8]],
  ],
  '-': [
    [[0.8, 3.4], [3.7, 3.4]],
  ],
  '.': [
    [[1.7, 6.2], [2.8, 6.2]],
  ],
};

/**
 * Center the routed text inside the SVG viewBox (centerX, centerY) and return
 * M3 rectangles, terminal vias, and outer lead-out anchor points.
 */
export function buildCenteredTextRouting(lines, centerX, centerY) {
  const g = CONFIG.glyph;
  const lineMetrics = lines.map((line) => {
    const upper = line.toUpperCase();
    let w = 0;
    for (let i = 0; i < upper.length; i++) {
      w += upper[i] === ' ' ? g.spaceWidth : g.width;
      if (i < upper.length - 1) w += g.charSpacing;
    }
    return { text: upper, width: w };
  });

  const maxLineWidth = Math.max(...lineMetrics.map((m) => m.width));
  const totalTextHeight =
    lines.length * g.height + (lines.length - 1) * g.rowSpacing;

  const rects = [];
  const viaMap = new Map();
  const topAnchors = [];
  const bottomAnchors = [];

  const startY = centerY - totalTextHeight * 0.5;
  let lastTopAnchorX = -Infinity;
  let lastBotAnchorX = -Infinity;

  lineMetrics.forEach((metric, rowIdx) => {
    let cursorX = centerX - metric.width * 0.5;
    const rowY = startY + rowIdx * (g.height + g.rowSpacing);

    for (let i = 0; i < metric.text.length; i++) {
      const ch = metric.text[i];
      if (ch === ' ') {
        cursorX += g.spaceWidth + g.charSpacing;
        continue;
      }

      const glyphPolys = MANHATTAN_GLYPHS[ch];
      if (glyphPolys) {
        for (let pIdx = 0; pIdx < glyphPolys.length; pIdx++) {
          const worldPoly = glyphPolys[pIdx].map(([px, py]) => [
            cursorX + px,
            rowY + py,
          ]);
          rects.push(...rectsFromPolyline(worldPoly, g.strokeHalfWidth));

          const endpoints = [worldPoly[0], worldPoly[worldPoly.length - 1]];
          endpoints.forEach(([vx, vy]) => {
            const key = `${vx.toFixed(2)},${vy.toFixed(2)}`;
            if (!viaMap.has(key)) {
              viaMap.set(key, { x: vx, y: vy });
              if (rowIdx === 0 && Math.abs(vy - rowY) < 0.2 && vx - lastTopAnchorX >= 7.5) {
                topAnchors.push([vx, vy]);
                lastTopAnchorX = vx;
              }
              if (rowIdx === lines.length - 1 && Math.abs(vy - (rowY + g.height)) < 0.2 && vx - lastBotAnchorX >= 8.0) {
                bottomAnchors.push([vx, vy]);
                lastBotAnchorX = vx;
              }
            }
          });
        }
      }

      cursorX += g.width + g.charSpacing;
    }
  });

  const vias = Array.from(viaMap.values());
  for (const v of vias) {
    rects.push({
      x0: v.x - g.viaPadHalfWidth,
      y0: v.y - g.viaPadHalfWidth,
      x1: v.x + g.viaPadHalfWidth,
      y1: v.y + g.viaPadHalfWidth,
    });
  }

  return {
    rects,
    vias,
    topAnchors,
    bottomAnchors,
    bounds: {
      x0: centerX - maxLineWidth * 0.5,
      y0: startY,
      x1: centerX + maxLineWidth * 0.5,
      y1: startY + totalTextHeight,
    },
  };
}
