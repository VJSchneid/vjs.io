/**
 * ============================================================================
 * CONFIGURATION — Edit name, palette, parallax depths, and routing density here
 * Re-run `node build.mjs` after changing geometry/colors to bake static SVGs.
 * ============================================================================
 */
export const CONFIG = {
  // Name routed onto the M3 top metal layer
  textDesktop: ['VIKTOR SCHNEIDER'],
  textMobile: ['VIKTOR', 'SCHNEIDER'],
  mobileBreakpoint: 760,

  // Glyph geometry in die grid units
  glyph: {
    width: 4.5,
    height: 6.8,
    charSpacing: 1.9,
    spaceWidth: 2.8,
    rowSpacing: 3.6,
    strokeHalfWidth: 0.34,
    viaPadHalfWidth: 0.50,
    viaPinHalfWidth: 0.20,
  },

  // Deterministic seed for M1/M2 background interconnect generation
  seed: 20261218,

  // ViewBox definitions and overscanned routing bounds (covers ultrawide/tall screens)
  viewport: {
    desktop: {
      vbW: 1400,
      vbH: 840,
      svgScale: 10.6,
      overscanX: 720,
      overscanY: 600,
    },
    mobile: {
      vbW: 720,
      vbH: 1100,
      svgScale: 9.8,
      overscanX: 550,
      overscanY: 600,
    },
  },

  // Camera-window parallax amplitudes (in CSS pixels; layers move opposite cursor)
  parallax: {
    substrate: 0.0,
    m1: 8.0,
    m2: 18.0,
    m3: 34.0,
  },

  // Cyberpunk Cyan / Silver / Gold Top-Down Palette
  palette: {
    substrate: {
      grid: 'rgba(34, 211, 238, 0.065)',
      majorGrid: 'rgba(34, 211, 238, 0.12)',
      fiducial: 'rgba(34, 211, 238, 0.24)',
    },
    m1: {
      topStops: ['#0c4a6e', '#0e7490', '#155e75', '#0891b2', '#0e7490'],
      rimTopLeft: 'rgba(165, 243, 252, 0.35)',
      rimBottomRight: 'rgba(4, 20, 36, 0.7)',
      shadow: 'rgba(2, 5, 12, 0.50)',
      hazeOverlay: 'rgba(4, 15, 28, 0.44)',
    },
    m2: {
      topStops: ['#64748b', '#cbd5e1', '#94a3b8', '#e2e8f0', '#94a3b8'],
      rimTopLeft: 'rgba(248, 250, 252, 0.52)',
      rimBottomRight: 'rgba(15, 23, 42, 0.72)',
      shadow: 'rgba(2, 5, 12, 0.56)',
      hazeOverlay: 'rgba(5, 17, 30, 0.24)',
    },
    via: {
      collar: '#b45309',
      recess: '#451a03',
      pin: '#fde047',
      pinHighlight: 'rgba(254, 249, 195, 0.9)',
      m1m2Pad: '#0e7490',
      m1m2Core: '#fbbf24',
    },
    m3: {
      topStops: ['#fef08a', '#f59e0b', '#fde68a', '#d97706', '#fef3c7', '#b45309', '#fde047'],
      rimTopLeft: 'rgba(254, 249, 195, 0.92)',
      rimBottomRight: 'rgba(92, 34, 4, 0.88)',
      shadowHard: 'rgba(1, 4, 10, 0.70)',
      shadowSoft: 'rgba(1, 4, 10, 0.34)',
    },
  },
};
