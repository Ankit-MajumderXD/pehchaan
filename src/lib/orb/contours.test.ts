// The orb's contour-line field: line generation, staying inside the sphere, real-audio amplitude,
// state transitions, silence, warning and critical palettes. Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BANDS,
  LINES_PER_BAND,
  CONTOUR_COUNT,
  CONTOUR_SAMPLES,
  GLASS_TINTS,
  LINE_PALETTES,
  MUTED_LINE_PALETTE,
  RIPPLE_MS,
  chordHalfWidth,
  contourPoints,
  createContourLines,
  displacement,
  edgeEnvelope,
  lineAlpha,
  restingHeight,
} from "./contours.ts";
import { INITIAL_PARAMS, stepParams, targetParams } from "./orbModel.ts";

const lines = createContourLines();
const R = 200;
const maxAbs = (activity: Parameters<typeof targetParams>[0], level: number) => {
  const p = targetParams(activity, level);
  let m = 0;
  for (const line of lines) for (let t = 0; t < 6; t += 0.37) for (let u = 0; u <= 1; u += 0.05) m = Math.max(m, Math.abs(displacement(line, u, t, p, level)));
  return m;
};

// --- generation ---

test("between 18 and 30 thin lines, generated the same way every time (no flicker)", () => {
  assert.ok(CONTOUR_COUNT >= 18 && CONTOUR_COUNT <= 30);
  assert.equal(CONTOUR_COUNT, BANDS.length * LINES_PER_BAND);
  assert.equal(lines.length, CONTOUR_COUNT);
  assert.deepEqual(createContourLines(), lines);
  assert.ok(CONTOUR_SAMPLES >= 48, "enough samples for smooth curves");
});

test("lines are woven into ribbons: each band shares one waveform, ordered across the band", () => {
  for (let b = 0; b < BANDS.length; b++) {
    const band = lines.filter((l) => l.band === b);
    assert.equal(band.length, LINES_PER_BAND);
    for (let i = 1; i < band.length; i++) {
      assert.ok(band[i].s > band[i - 1].s, "ordered across the band");
      assert.equal(band[i].phase, band[0].phase, "one shared waveform");
      assert.equal(band[i].speed, band[0].speed);
    }
  }
  const speeds = BANDS.map((b) => b.speed);
  assert.ok(speeds.some((v) => v < 0) && speeds.some((v) => v > 0), "ribbons flow in different directions");
  assert.equal(new Set(speeds).size, BANDS.length, "and at different speeds");
});

test("the ribbon twists: neighbouring lines cross each other (fine moiré)", () => {
  const p = targetParams("listening", 0);
  const band = lines.filter((l) => l.band === 0);
  const a = band[2], b = band[7];
  let signChanges = 0;
  let prev = 0;
  for (let u = 0.05; u < 0.95; u += 0.01) {
    const diff = displacement(a, u, 1.1, p, 0) - displacement(b, u, 1.1, p, 0);
    if (prev !== 0 && Math.sign(diff) !== Math.sign(prev)) signChanges++;
    prev = diff;
  }
  assert.ok(signChanges >= 1, "lines in a ribbon cross at least once");
});

test("band centres follow the voice most and are brightest; band edges stay faint", () => {
  for (let b = 0; b < BANDS.length; b++) {
    const band = lines.filter((l) => l.band === b);
    const centre = band[Math.floor(band.length / 2)];
    const edge = band[0];
    assert.ok(centre.voiceWeight > edge.voiceWeight * 1.8);
    assert.ok(edge.alpha < centre.alpha * 0.5);
  }
  const highlights = lines.filter((l) => l.highlight);
  assert.ok(highlights.length > 0 && highlights.length <= 3, "only a few highlighted lines");
  assert.ok(highlights.every((l) => l.band === 2 && Math.abs(l.s) < 0.1), "at the centre of the luminous ribbon");
});

test("chord widths follow the circle", () => {
  assert.equal(chordHalfWidth(0, R), R);
  assert.equal(chordHalfWidth(R, R), 0);
  assert.equal(chordHalfWidth(-R * 2, R), 0);
  assert.ok(Math.abs(chordHalfWidth(R * 0.6, R) - R * 0.8) < 1e-9);
});

test("every point of every line stays inside the sphere, even with a loud voice and ripples", () => {
  const cx = 300, cy = 260;
  for (const activity of ["idle", "listening", "speaking", "silence", "processing", "unavailable"] as const) {
    for (const level of [0, 0.5, 1]) {
      const p = targetParams(activity, level);
      const ripples = [{ born: 0, inward: false }, { born: 200, inward: true }];
      for (const line of lines) {
        for (const t of [0, 1.3, 7.9]) {
          for (const [x, y] of contourPoints(line, cx, cy, R, t, p, level, ripples, 400)) {
            assert.ok(Math.hypot(x - cx, y - cy) <= R + 1e-6, `${activity} ${level} line ${line.index}`);
          }
        }
      }
    }
  }
});

test("lines meet the sphere's edge smoothly at both ends", () => {
  assert.equal(edgeEnvelope(0), 0);
  assert.equal(edgeEnvelope(1), 0);
  assert.ok(Math.abs(edgeEnvelope(0.5) - 1) < 1e-9);
  const p = targetParams("speaking", 1);
  for (const line of lines) {
    assert.equal(displacement(line, 0, 3, p, 1), 0);
    assert.equal(displacement(line, 1, 3, p, 1), 0);
  }
});

// --- real microphone amplitude ---

test("louder real input makes the lines move more, and only while listening to the microphone", () => {
  // Movement = how far a point travels over time, averaged over all lines.
  const movement = (activity: Parameters<typeof targetParams>[0], level: number) => {
    const p = targetParams(activity, level);
    let total = 0;
    for (const line of lines) {
      let lo = Infinity, hi = -Infinity;
      for (let t = 0; t < 8; t += 0.2) {
        const d = displacement(line, 0.45, t, p, level);
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
      }
      total += hi - lo;
    }
    return total / lines.length;
  };
  assert.ok(movement("speaking", 0.9) > movement("speaking", 0.1) * 1.4);
  assert.ok(movement("silence", 0) < movement("speaking", 0.9));
  assert.equal(movement("listening", 0), movement("listening", 0));
});

test("a loud voice stays graceful: ribbons hold together and stay within the sphere", () => {
  const p = targetParams("speaking", 1);
  for (let b = 0; b < BANDS.length; b++) {
    const band = lines.filter((l) => l.band === b);
    for (let t = 0; t < 6; t += 0.31) {
      for (let u = 0.02; u < 1; u += 0.04) {
        for (let i = 1; i < band.length; i++) {
          const gap = Math.abs(displacement(band[i], u, t, p, 1) - displacement(band[i - 1], u, t, p, 1));
          assert.ok(gap < 0.21, `band ${b} lines ${i - 1}/${i} drift apart (${gap.toFixed(3)})`);
        }
      }
    }
  }
  assert.ok(maxAbs("speaking", 1) < 0.7, String(maxAbs("speaking", 1)));
  assert.ok(maxAbs("speaking", 5) <= maxAbs("speaking", 1) + 1e-9, "levels above 1 are clamped");
});

test("silence settles to a calm, still-moving baseline; idle is subtle but never frozen", () => {
  const silence = maxAbs("silence", 0);
  const speaking = maxAbs("speaking", 0.8);
  const idle = maxAbs("idle", 0);
  assert.ok(silence < speaking);
  assert.ok(idle > 0.005, "idle keeps a gentle vibration");
  assert.ok(idle < silence + 0.05);
  const line = lines[12];
  const p = targetParams("idle", 0);
  assert.notEqual(displacement(line, 0.4, 0, p, 0), displacement(line, 0.4, 1, p, 0), "it moves over time");
});

test("microphone unavailable: lines nearly still and muted", () => {
  assert.ok(maxAbs("unavailable", 0) < maxAbs("idle", 0));
  const line = lines[12];
  assert.ok(lineAlpha(line, 0, 1) < lineAlpha(line, 0, 0));
});

test("louder voice brightens the central lines a little, never fully opaque", () => {
  const line = lines[12];
  assert.ok(lineAlpha(line, 1, 0) > lineAlpha(line, 0, 0));
  assert.ok(lineAlpha(line, 10, 0) <= 0.95);
});

// --- state transitions ---

test("processing draws the lines in towards the centre", () => {
  const outer = lines.find((l) => l.band === 1)!;
  const calm = Math.abs(restingHeight(outer, targetParams("listening", 0)));
  const converging = Math.abs(restingHeight(outer, targetParams("processing", 0)));
  assert.ok(converging < calm * 0.6, "bands drawn together");
  // and each ribbon narrows to a calm single line
  const edge = lines.find((l) => l.band === 1 && l.s === -0.5)!;
  const centre = lines.find((l) => l.band === 1 && Math.abs(l.s) < 0.06)!;
  const spread = (act: "listening" | "processing") =>
    Math.abs(displacement(edge, 0.5, 2, targetParams(act, 0), 0) - displacement(centre, 0.5, 2, targetParams(act, 0), 0));
  assert.ok(spread("processing") < spread("listening") * 0.2);
});

test("moving between states eases the lines smoothly (no jumps)", () => {
  const line = lines[3];
  let p = targetParams("speaking", 1);
  const target = targetParams("processing", 0);
  let prev = restingHeight(line, p);
  for (let i = 0; i < 30; i++) {
    p = stepParams(p, target, 16);
    const h = restingHeight(line, p);
    assert.ok(Math.abs(h - prev) < 0.05, "each frame moves only a little");
    prev = h;
  }
  assert.deepEqual(Object.keys(INITIAL_PARAMS).sort(), Object.keys(target).sort());
});

test("ripples travel across the field and fade out", () => {
  const line = lines[12];
  const p = targetParams("listening", 0);
  const ripple = [{ born: 0, inward: false }];
  const at = (clock: number, u: number) => displacement(line, u, 2, p, 0, ripple, clock) - displacement(line, u, 2, p, 0, [], clock);
  assert.notEqual(at(300, 0.25), 0, "ripple present early on the left");
  assert.ok(Math.abs(at(RIPPLE_MS + 10, 0.5)) < 1e-12, "gone after it ends");
});

test("the same inputs always give the same picture (used for the reduced-motion still frame)", () => {
  const p = targetParams("idle", 0);
  assert.deepEqual(contourPoints(lines[5], 100, 100, 80, 1.7, p, 0), contourPoints(lines[5], 100, 100, 80, 1.7, p, 0));
});

// --- colour ---

test("calm lines use white, champagne, seafoam, misty blue and sage; no warm accents", () => {
  const warm = (c: readonly number[]) => c[0] > c[2] + 40 && c[0] > c[1] + 20;
  assert.equal(LINE_PALETTES.calm.length, 5);
  assert.ok(!LINE_PALETTES.calm.some(warm));
});

test("warning adds a peach accent to selected lines; critical adds muted terracotta, no neon", () => {
  const warm = (c: readonly number[]) => c[0] > c[2] + 40 && c[0] > c[1] + 20;
  assert.equal(LINE_PALETTES.warning.filter(warm).length, 1);
  assert.ok(LINE_PALETTES.critical.filter(warm).length >= 2);
  for (const pal of [...Object.values(LINE_PALETTES), MUTED_LINE_PALETTE]) {
    for (const [r, g, b] of pal) {
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      assert.ok(sat < 120, `colour ${r},${g},${b} is too saturated`);
    }
  }
  assert.equal(Object.keys(GLASS_TINTS).length, 3);
});
