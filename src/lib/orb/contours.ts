// The voice orb's inner "vibration field": thin lines woven into three silk-like ribbons of sound,
// floating inside a glass sphere. Pure maths (no DOM), so the geometry can be tested in Node.
//
// Each ribbon is a band of lines that share one waveform. Every line in a band is shifted a little in
// phase (the "twist"), so the band turns over on itself and its lines cross at soft nodes, which gives
// the fine moiré of real sound-wave art. The three bands flow at different speeds and directions and
// weave through each other. Everything pinches to a point at the sphere's edge, like a lens.
//
// Height of line s (position across its band, -0.5..0.5) at u (0 = left edge, 1 = right edge), time t:
//   d = env(u) · [ (A·a_b + V) · sin(2π·k_b·u + φ_b + v_b·t + τ_b·s·(1 + 0.25·level))     twisting ribbon
//                 + w_b·s·(0.75 + 0.25·cos(π·u + 0.6·v_b·t + φ_b))                         breathing width
//                 + 0.35·V·sin(2π·2.3·k_b·u − 1.4·v_b·t + 2s) ]                           voice shimmer
//       + ripple(u)
//   env(u) = sin(πu)^1.6,  A = calm amplitude (compressed when loud),  V = real voice level term only.

import type { OrbParams, OrbTone, Rgb } from "./orbModel.ts";

type Band = {
  /** Index into the tone palette for most lines; every third line uses the accent. */
  colour: number;
  accent: number;
  phase: number;
  /** Spatial frequency: waves across the sphere. */
  k: number;
  /** Flow speed; negative flows the other way. */
  speed: number;
  /** Phase spread across the band, in radians: how much the ribbon twists. */
  twist: number;
  /** Band thickness, as a share of the radius. */
  width: number;
  amp: number;
  /** Resting height of the band centre, as a share of the radius. */
  y: number;
  /** Base opacity of the band's centre line. */
  alpha: number;
  voiceGain: number;
};

/** A seafoam ribbon, a misty-blue ribbon (flowing the other way), and a luminous white/champagne ribbon. */
export const BANDS: readonly Band[] = [
  { colour: 2, accent: 4, phase: 0, k: 0.95, speed: 1.0, twist: 2.3, width: 0.42, amp: 1.0, y: -0.06, alpha: 0.72, voiceGain: 1.0 },
  { colour: 3, accent: 3, phase: 2.2, k: 0.78, speed: -0.72, twist: -2.6, width: 0.52, amp: 0.9, y: 0.07, alpha: 0.6, voiceGain: 0.8 },
  { colour: 0, accent: 1, phase: 4.1, k: 1.22, speed: 1.32, twist: 1.8, width: 0.3, amp: 0.8, y: 0, alpha: 0.95, voiceGain: 1.15 },
];

export const LINES_PER_BAND = 10;
export const CONTOUR_COUNT = BANDS.length * LINES_PER_BAND;
/** Samples along each line: smooth curves without corners, cheap enough for phones. */
export const CONTOUR_SAMPLES = 64;

export type ContourLine = {
  index: number;
  band: number;
  /** Position across the band, -0.5 (one edge) to 0.5 (other edge). */
  s: number;
  /** Resting height of the line's band centre, as a share of the radius. */
  y0: number;
  phase: number;
  speed: number;
  k: number;
  twist: number;
  width: number;
  amp: number;
  /** 0–1+: how strongly this line follows the voice (band centres most). */
  voiceWeight: number;
  /** 0–1 base opacity: band centres are bright, band edges fade. */
  alpha: number;
  /** Index into the tone palette. */
  colour: number;
  /** Drawn a little thicker, with a faint glow (the centre lines of the luminous band). */
  highlight: boolean;
};

/** Deterministic line set (same every render, so nothing flickers between frames). */
export function createContourLines(): ContourLine[] {
  const lines: ContourLine[] = [];
  BANDS.forEach((band, b) => {
    for (let j = 0; j < LINES_PER_BAND; j++) {
      const s = j / (LINES_PER_BAND - 1) - 0.5;
      const centre = (1 - Math.abs(2 * s)) ** 1.5; // 1 at the band centre, 0 at its edges
      lines.push({
        index: lines.length,
        band: b,
        s,
        y0: band.y,
        phase: band.phase,
        speed: band.speed,
        k: band.k,
        twist: band.twist,
        width: band.width,
        amp: band.amp,
        voiceWeight: band.voiceGain * (0.35 + 0.65 * centre),
        alpha: band.alpha * (0.28 + 0.72 * centre),
        colour: j % 3 === 1 ? band.accent : band.colour,
        highlight: b === 2 && (j === 4 || j === 5),
      });
    }
  });
  return lines;
}

/** Half the width of the circle at height y (same units as r). 0 outside the circle. */
export function chordHalfWidth(y: number, r: number): number {
  return y >= r || y <= -r ? 0 : Math.sqrt(r * r - y * y);
}

/** Pinch to zero at both ends: the ribbons meet the sphere's edge in a fine point. */
export function edgeEnvelope(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  return Math.sin(Math.PI * u) ** 1.6;
}

export type Ripple = { born: number; inward: boolean };
export const RIPPLE_MS = 1600;

/** Calm wave height: full in the quiet range, compressed above it so speech never turns into chaos. */
export function calmAmplitude(p: OrbParams): number {
  return 2.6 * Math.min(p.amplitude, 0.1) + 0.45 * Math.max(0, p.amplitude - 0.1);
}

/**
 * Vertical displacement of one line at u (0..1), as a share of the radius, relative to its band's rest height.
 * level must come from the real microphone (0 when there is no live audio).
 */
export function displacement(line: ContourLine, u: number, t: number, p: OrbParams, level: number, ripples: readonly Ripple[] = [], clock = 0): number {
  const env = edgeEnvelope(u);
  if (env === 0) return 0;
  const tau = Math.PI * 2;
  const lv = Math.max(0, Math.min(1, level));
  const open = 1 - p.converge; // processing untwists and narrows the ribbons into one calm line
  const voice = lv * line.voiceWeight * (0.035 + Math.min(p.ribbon, 0.45) * 0.2);
  const ribbon =
    (calmAmplitude(p) * line.amp + voice) * Math.sin(tau * line.k * u + line.phase + line.speed * t + line.twist * line.s * (1 + 0.25 * lv) * open);
  const width = line.width * open * line.s * (0.75 + 0.25 * Math.cos(Math.PI * u + 0.6 * line.speed * t + line.phase));
  const shimmer = 0.35 * voice * Math.sin(tau * 2.3 * line.k * u - 1.4 * line.speed * t + 2 * line.s);
  let ripple = 0;
  for (const r of ripples) {
    const age = (clock - r.born) / RIPPLE_MS;
    if (age < 0 || age >= 1) continue;
    // A soft swell travelling across the field (left to right), or settling inward while checking.
    const centre = r.inward ? 0.5 : -0.1 + age * 1.2;
    const spread = r.inward ? 0.5 * (1 - age) + 0.05 : 0.13;
    const bump = Math.exp(-(((u - centre) / spread) ** 2));
    ripple += bump * (1 - age) * (r.inward ? -0.02 : 0.045) * line.voiceWeight * Math.sin(tau * 2.5 * u - age * 6 + line.s * 3);
  }
  return env * (ribbon + width + shimmer + ripple);
}

/** Resting height of the line's band after convergence (processing draws the bands together). */
export function restingHeight(line: ContourLine, p: OrbParams): number {
  return line.y0 * (1 - 0.6 * p.converge);
}

/**
 * Points of one line in canvas units. Every point stays inside the circle of radius r around (cx, cy):
 * x runs along the chord at the band's height, and the displacement is limited to the available room.
 */
export function contourPoints(
  line: ContourLine,
  cx: number,
  cy: number,
  r: number,
  t: number,
  p: OrbParams,
  level: number,
  ripples: readonly Ripple[] = [],
  clock = 0,
  samples = CONTOUR_SAMPLES,
): [number, number][] {
  const yRest = restingHeight(line, p) * r;
  const half = chordHalfWidth(yRest, r) * 0.985;
  const pts: [number, number][] = [];
  for (let s = 0; s <= samples; s++) {
    const u = s / samples;
    const x = cx - half + u * 2 * half;
    let y = yRest + displacement(line, u, t, p, level, ripples, clock) * r;
    const dx = x - cx;
    const maxY = Math.sqrt(Math.max(0, r * r * 0.97 - dx * dx));
    y = Math.max(-maxY, Math.min(maxY, y));
    pts.push([x, cy + y]);
  }
  return pts;
}

// ------------------------------------------------------------------ colour

/** Palette: [white, champagne, seafoam, misty blue, soft sage]. */
export const LINE_PALETTES: Record<OrbTone, readonly Rgb[]> = {
  calm: [
    [255, 255, 255],
    [246, 233, 204], // champagne
    [96, 156, 140], // seafoam, deepened so it reads on glass
    [104, 150, 176], // misty blue, deepened
    [150, 164, 112], // soft sage
  ],
  warning: [
    [255, 255, 255],
    [246, 233, 204],
    [96, 156, 140],
    [214, 150, 118], // the misty-blue ribbon warms to soft peach
    [150, 164, 112],
  ],
  critical: [
    [255, 250, 244],
    [240, 218, 182], // champagne
    [176, 104, 82], // muted terracotta
    [210, 146, 116],
    [150, 160, 140],
  ],
};

export const MUTED_LINE_PALETTE: readonly Rgb[] = [
  [250, 250, 248],
  [222, 220, 212],
  [150, 156, 152],
  [156, 160, 164],
  [170, 172, 160],
];

/** Glass tints per tone: [centre, rim, glow]. */
export const GLASS_TINTS: Record<OrbTone, readonly [Rgb, Rgb, Rgb]> = {
  calm: [[232, 243, 238], [172, 205, 196], [160, 192, 207]],
  warning: [[240, 242, 234], [190, 208, 196], [228, 208, 190]],
  critical: [[244, 238, 230], [206, 196, 180], [226, 198, 180]],
};

/** Opacity of a line: bright band centres, a little brighter when the voice is loud, faint when muted. */
export function lineAlpha(line: ContourLine, level: number, mute: number): number {
  const a = line.alpha + Math.max(0, Math.min(1, level)) * line.voiceWeight * 0.18;
  return Math.min(0.95, a) * (1 - 0.45 * mute);
}
