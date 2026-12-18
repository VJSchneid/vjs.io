/**
 * Exact 2D orthogonal boundary extraction for top-down bevel highlights.
 */
const EPS = 1e-5;

function subtractIntervals(baseStart, baseEnd, cutouts) {
  let intervals = [[baseStart, baseEnd]];
  for (const [c0, c1] of cutouts) {
    if (c1 <= baseStart + EPS || c0 >= baseEnd - EPS) continue;
    const next = [];
    for (const [s, e] of intervals) {
      if (c1 <= s + EPS || c0 >= e - EPS) {
        next.push([s, e]);
      } else {
        if (c0 > s + EPS) next.push([s, c0]);
        if (c1 < e - EPS) next.push([c1, e]);
      }
    }
    intervals = next;
    if (intervals.length === 0) break;
  }
  return intervals;
}

export function rectsFromPolyline(points, hw) {
  const rects = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    rects.push({
      x0: Math.min(ax, bx) - hw,
      y0: Math.min(ay, by) - hw,
      x1: Math.max(ax, bx) + hw,
      y1: Math.max(ay, by) + hw,
    });
  }
  return rects;
}

/**
 * Extract exposed top/left (-y, -x) specular edges and bottom/right (+y, +x)
 * shadow bevel edges so merged top-down traces have zero internal seam lines.
 */
export function extractTopDownBevels(rects) {
  const topLeftEdges = [];
  const bottomRightEdges = [];

  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    const cutTop = [];
    const cutLeft = [];
    const cutBottom = [];
    const cutRight = [];

    for (let j = 0; j < rects.length; j++) {
      if (i === j) continue;
      const q = rects[j];

      if (q.y0 < r.y0 - EPS && q.y1 >= r.y0 - EPS && q.x1 > r.x0 + EPS && q.x0 < r.x1 - EPS) {
        cutTop.push([q.x0, q.x1]);
      }
      if (q.x0 < r.x0 - EPS && q.x1 >= r.x0 - EPS && q.y1 > r.y0 + EPS && q.y0 < r.y1 - EPS) {
        cutLeft.push([q.y0, q.y1]);
      }
      if (q.y0 <= r.y1 + EPS && q.y1 > r.y1 + EPS && q.x1 > r.x0 + EPS && q.x0 < r.x1 - EPS) {
        cutBottom.push([q.x0, q.x1]);
      }
      if (q.x0 <= r.x1 + EPS && q.x1 > r.x1 + EPS && q.y1 > r.y0 + EPS && q.y0 < r.y1 - EPS) {
        cutRight.push([q.y0, q.y1]);
      }
    }

    for (const [s, e] of subtractIntervals(r.x0, r.x1, cutTop)) {
      topLeftEdges.push({ h: true, c: r.y0, a: s, b: e });
    }
    for (const [s, e] of subtractIntervals(r.y0, r.y1, cutLeft)) {
      topLeftEdges.push({ h: false, c: r.x0, a: s, b: e });
    }
    for (const [s, e] of subtractIntervals(r.x0, r.x1, cutBottom)) {
      bottomRightEdges.push({ h: true, c: r.y1, a: s, b: e });
    }
    for (const [s, e] of subtractIntervals(r.y0, r.y1, cutRight)) {
      bottomRightEdges.push({ h: false, c: r.x1, a: s, b: e });
    }
  }

  return { rects, topLeftEdges, bottomRightEdges };
}
