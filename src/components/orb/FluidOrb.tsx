"use client";

import { useEffect, useRef } from "react";
import { INITIAL_PARAMS, mixRgb, smoothLevel, stepParams, targetParams, type OrbActivity, type OrbParams, type OrbTone, type Rgb } from "@/lib/orb/orbModel";
import {
  GLASS_TINTS,
  LINE_PALETTES,
  MUTED_LINE_PALETTE,
  RIPPLE_MS,
  contourPoints,
  createContourLines,
  lineAlpha,
  type Ripple,
} from "@/lib/orb/contours";
import { createFrameLoop } from "@/lib/orb/frameLoop";

// The signature voice orb: a glass sphere holding a field of thin, continuously vibrating contour lines.
// Decorative: the state is always also given in text by the parent. Plain 2D canvas, no 3D library.
// The animation pauses when the tab is hidden or the orb is off screen, and is replaced by one still
// frame under prefers-reduced-motion. Only real microphone level (getLevel) makes the lines grow.

type Props = {
  activity: OrbActivity;
  tone: OrbTone;
  /** Returns the current microphone level, 0–1. Only real audio should be passed here. */
  getLevel?: () => number;
  /** Change this number to send one soft ripple across the lines (for example, when new words arrive). */
  pulse?: number;
  className?: string;
};

type Sim = {
  params: OrbParams;
  palette: Rgb[];
  glass: [Rgb, Rgb, Rgb];
  level: number;
  phase: number;
  clock: number;
  ripples: Ripple[];
  lastRipple: number;
  lastInward: number;
};

const INWARD_EVERY_MS = 1100;
const LINES = createContourLines();
const LINES_BY_BAND = [0, 1, 2].map((b) => LINES.filter((l) => l.band === b));
/** Back to front: misty blue, seafoam, then the luminous white ribbon. */
const DRAW_ORDER = [1, 0, 2] as const;

export function FluidOrb({ activity, tone, getLevel, pulse = 0, className = "" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef({ activity, tone, getLevel });
  const sim = useRef<Sim>({
    params: { ...INITIAL_PARAMS },
    palette: [...LINE_PALETTES.calm],
    glass: [...GLASS_TINTS.calm] as Sim["glass"],
    level: 0,
    phase: 0,
    clock: 0,
    ripples: [],
    lastRipple: -Infinity,
    lastInward: -Infinity,
  });
  const redrawStill = useRef<() => void>(() => {});

  // Keep the latest props where the animation loop can read them without restarting.
  useEffect(() => {
    live.current = { activity, tone, getLevel };
    redrawStill.current();
  }, [activity, tone, getLevel]);

  // A ripple when the parent asks for one (skipped on first render).
  const firstPulse = useRef(true);
  useEffect(() => {
    if (firstPulse.current) {
      firstPulse.current = false;
      return;
    }
    const s = sim.current;
    s.ripples.push({ born: s.clock, inward: false });
    s.lastRipple = s.clock;
  }, [pulse]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let onScreen = true;

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }

    function frame(_time: number, dt: number) {
      const s = sim.current;
      const { activity: act, tone: tn, getLevel: read } = live.current;
      s.clock += dt;

      // Real microphone level only; anything else keeps the lines at rest.
      const raw = act === "speaking" || act === "silence" ? (read?.() ?? 0) : 0;
      const prevLevel = s.level;
      s.level = smoothLevel(s.level, raw, dt);
      if (s.level - prevLevel > 0.06 && s.level > 0.45 && s.clock - s.lastRipple > 650) {
        s.ripples.push({ born: s.clock, inward: false });
        s.lastRipple = s.clock;
      }
      if (act === "processing" && s.clock - s.lastInward > INWARD_EVERY_MS) {
        s.ripples.push({ born: s.clock, inward: true });
        s.lastInward = s.clock;
      }
      s.ripples = s.ripples.filter((r) => s.clock - r.born < RIPPLE_MS);

      s.params = stepParams(s.params, targetParams(act, s.level), dt);
      const k = 1 - Math.exp(-dt / 800);
      const palette = LINE_PALETTES[tn];
      s.palette = s.palette.map((c, i) => mixRgb(c, palette[i], k));
      const glass = GLASS_TINTS[tn];
      s.glass = s.glass.map((c, i) => mixRgb(c, glass[i], k)) as Sim["glass"];
      s.phase += (dt / 1000) * s.params.speed;

      draw(ctx!, canvas!.width, canvas!.height, s);
    }

    const loop = createFrameLoop(
      { request: (cb) => window.requestAnimationFrame(cb), cancel: (id) => window.cancelAnimationFrame(id) },
      frame,
    );

    function still() {
      // One calm, settled frame: no motion, no audio reaction.
      const s = sim.current;
      const { activity: act, tone: tn } = live.current;
      s.params = targetParams(act, 0);
      s.palette = [...LINE_PALETTES[tn]];
      s.glass = [...GLASS_TINTS[tn]] as Sim["glass"];
      s.level = 0;
      s.ripples = [];
      s.phase = 1.7;
      resize();
      draw(ctx!, canvas!.width, canvas!.height, s);
    }

    function sync() {
      resize();
      if (reduceQuery.matches) {
        loop.stop();
        still();
      } else if (document.hidden || !onScreen) {
        loop.stop();
      } else {
        loop.start();
      }
    }

    redrawStill.current = () => {
      if (reduceQuery.matches) still();
    };

    const ro = new ResizeObserver(() => {
      resize();
      if (!loop.running) {
        if (reduceQuery.matches) still();
        else draw(ctx, canvas.width, canvas.height, sim.current);
      }
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      sync();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    reduceQuery.addEventListener("change", sync);
    sync();

    return () => {
      loop.stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduceQuery.removeEventListener("change", sync);
      redrawStill.current = () => {};
    };
  }, []);

  return (
    <div aria-hidden="true" data-testid="voice-orb" data-activity={activity} data-tone={tone} className={`relative aspect-square ${className}`}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}

// ------------------------------------------------------------------ drawing

function rgba(c: Rgb, a: number): string {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

function draw(ctx: CanvasRenderingContext2D, w: number, h: number, s: Sim) {
  const p = s.params;
  const [centre, rim, glow] = s.glass.map((c) => mixRgb(c, [222, 222, 216], p.mute * 0.8)) as Sim["glass"];
  const palette = s.palette.map((c, i) => mixRgb(c, MUTED_LINE_PALETTE[i], p.mute));
  const cx = w / 2;
  const cy = h * 0.47;
  const R = Math.min(w, h) * 0.39 * (1 + p.breathe * Math.sin((s.clock / 1000) * 1.1));

  ctx.clearRect(0, 0, w, h);

  // Soft shadow beneath the sphere.
  const shadowY = cy + R * 1.08;
  ctx.save();
  ctx.translate(cx, shadowY);
  ctx.scale(1, 0.22);
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.85);
  shadow.addColorStop(0, "rgba(57,72,61,0.16)");
  shadow.addColorStop(1, "rgba(57,72,61,0)");
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Very subtle atmospheric glow, a touch brighter with the voice.
  const halo = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.22);
  halo.addColorStop(0, rgba(glow, 0.22 + s.level * 0.14));
  halo.addColorStop(1, rgba(glow, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  // Glass body: pale and luminous at the top left, deepening to seafoam and misty blue at the rim,
  // so the pale lines read clearly against it.
  const body = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.05, cx, cy, R * 1.02);
  body.addColorStop(0, rgba(centre, 1));
  body.addColorStop(0.55, rgba(mixRgb(centre, rim, 0.55), 1));
  body.addColorStop(1, rgba(mixRgb(rim, glow, 0.45), 1));
  ctx.fillStyle = body;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

  // The vibration field: back ribbon (misty blue), middle (seafoam), then the luminous white ribbon on top.
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const lw = Math.max(1, R * 0.0055);
  for (const band of DRAW_ORDER) {
    ctx.globalCompositeOperation = band === 2 ? "screen" : "source-over";
    for (const line of LINES_BY_BAND[band]) {
      const pts = contourPoints(line, cx, cy, R, s.phase, p, s.level, s.ripples, s.clock);
      const a = lineAlpha(line, s.level, p.mute);
      const colour = palette[line.colour];
      if (line.highlight) {
        // A faint, wide pass underneath: a soft luminous glow, not a neon one.
        strokeLine(ctx, pts, fadeStroke(ctx, pts, colour, a * 0.16), lw * 5);
      }
      strokeLine(ctx, pts, fadeStroke(ctx, pts, colour, a), lw * (line.highlight ? 1.5 : 0.75 + 0.5 * line.voiceWeight));
    }
  }
  ctx.globalCompositeOperation = "source-over";

  // Depth: a gentle shade towards the rim, then the reflections.
  const depth = ctx.createRadialGradient(cx, cy, R * 0.62, cx, cy, R);
  depth.addColorStop(0, "rgba(57,72,61,0)");
  depth.addColorStop(1, "rgba(57,72,61,0.10)");
  ctx.fillStyle = depth;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

  // Top-left reflection: a soft, slightly flattened highlight.
  ctx.save();
  ctx.translate(cx - R * 0.36, cy - R * 0.5);
  ctx.rotate(-0.5);
  ctx.scale(1, 0.55);
  const shine = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.42);
  shine.addColorStop(0, "rgba(255,255,255,0.62)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = shine;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Bottom-right reflection: a thin crescent of light along the inner edge.
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = Math.max(1, R * 0.011);
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.94, Math.PI * 0.1, Math.PI * 0.36);
  ctx.stroke();
  ctx.restore();

  // A very fine glass boundary with a light inner rim.
  ctx.lineWidth = Math.max(1, R * 0.005);
  ctx.strokeStyle = "rgba(101,125,104,0.22)";
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.arc(cx, cy, R - Math.max(1.5, R * 0.012), 0, Math.PI * 2);
  ctx.stroke();
}

/** A stroke that fades in from the left edge and out at the right, so lines emerge from the glass. */
function fadeStroke(ctx: CanvasRenderingContext2D, pts: [number, number][], c: Rgb, a: number): CanvasGradient {
  const g = ctx.createLinearGradient(pts[0][0], 0, pts[pts.length - 1][0], 0);
  g.addColorStop(0, rgba(c, 0));
  g.addColorStop(0.2, rgba(c, a * 0.75));
  g.addColorStop(0.5, rgba(c, a));
  g.addColorStop(0.8, rgba(c, a * 0.75));
  g.addColorStop(1, rgba(c, 0));
  return g;
}

/** Smooth curve through the points (quadratic segments through midpoints: no corners). */
function strokeLine(ctx: CanvasRenderingContext2D, pts: [number, number][], style: CanvasGradient, width: number) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
  ctx.stroke();
}
