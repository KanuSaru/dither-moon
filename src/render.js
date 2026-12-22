// Draws the Moon into a canvas as 1-bit pixel art: a lit sphere at the real
// phase, textured, then ordered-dithered. Returns a small controller.

import { moonPhase } from "./phase.js";
import { hash, mapSampler } from "./surface.js";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const DEG = Math.PI / 180;

export const DEFAULTS = {
  date: null, // null = now, kept current
  color: null, // null = the canvas's CSS `color`
  pixelSize: "auto", // screen pixels per moon pixel; "auto" = 2 when small, else 3
  surface: "nasa", // "nasa" | a map object of your own (see mapSampler)
  drift: "sway", // "sway" (gentle libration-like wobble) | "spin" | "none"
  speed: 1,
  stars: 1, // star density; 0 = none
  fps: 9,
  seed: 0, // varies where the stars are
  relief: 1, // crater relief strength when the surface has elevation; 0 = flat
  hemisphere: "north", // "south" shows the Moon the way it looks from the southern hemisphere
  motion: "auto", // "auto" respects prefers-reduced-motion; "always" | "never"
  label: null, // accessible description; null = "<phase>, <n>% lit"
  interactive: true, // drag (or arrow keys) to turn the Moon and see the far side
  settle: 6, // seconds after letting go before it eases back to the real view; 0 = stay where left
  container: null, // element whose width sets the size; default: the canvas's parent
};

/** The surface: a map object as given, or NASA's map (any name), decoded once on first use. */
async function resolveSurface(surface, relief) {
  if (surface && typeof surface === "object") return mapSampler(surface, 0.05 * relief);
  const { loadNasaSurface } = await import("./nasa.js");
  return mapSampler(await loadNasaSurface(), 0.05 * relief);
}

/** What's drawn if the map can't be decoded: an even disc, still lit at the right phase. */
function plainSurface(mx, my, mz, out) {
  out[0] = 0.8;
  out[1] = 0;
  out[2] = 0;
}

function parseColor(css) {
  const s = (css || "").trim();
  let m = s.match(/^#([0-9a-f]{3})$/i);
  if (m) return [...m[1]].map((c) => parseInt(c + c, 16));
  m = s.match(/^#([0-9a-f]{6})/i);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = s.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (m) return [m[1], m[2], m[3]].map((n) => Math.round(Number(n)));
  return [230, 226, 214];
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {Partial<typeof DEFAULTS>} [options]
 */
export function createMoon(canvas, options = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("dither-moon: canvas 2D is not available");

  let opts = { ...DEFAULTS, ...options };
  let sampler = null;
  let surfaceKey = null;
  let S = 0;
  let image = null;
  let stars = [];
  let timer = 0;
  let visible = true;
  let destroyed = false;
  let lastLabel = "";
  const start = typeof performance !== "undefined" ? performance.now() : Date.now();
  const out = [0, 0, 0];
  // turning by hand, on top of the drift
  let userYaw = 0, userPitch = 0, velYaw = 0, velPitch = 0;
  let dragging = null;
  let lastTouch = -Infinity;
  let raf = 0;

  canvas.setAttribute("role", "img");
  canvas.style.display = "block";
  canvas.style.maxWidth = "100%";
  canvas.style.imageRendering = "pixelated";

  const reduce = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const animated = () =>
    opts.motion === "always" || (opts.motion !== "never" && !(reduce && reduce.matches));
  const box = () => opts.container || canvas.parentElement || canvas;

  function setup() {
    const width = box().clientWidth;
    if (!width) return false;
    const px = opts.pixelSize === "auto" ? (width < 260 ? 2 : 3) : Math.max(1, Number(opts.pixelSize) || 3);
    const size = Math.max(24, Math.floor(width / px));
    if (size !== S || !image) {
      S = size;
      canvas.width = S;
      canvas.height = S;
      image = ctx.createImageData(S, S);
    }
    canvas.style.width = `${S * px}px`;
    canvas.style.height = `${S * px}px`;
    stars = [];
    const want = Math.round(S * 0.35 * Math.max(0, Number(opts.stars) || 0));
    const r = S * 0.4;
    for (let k = 0; stars.length < want && k < 6000; k++) {
      const x = Math.floor(hash(k, 7, opts.seed + 1) * S);
      const y = Math.floor(hash(k, 3, opts.seed + 9) * S);
      if (Math.hypot(x - S / 2, y - S / 2) > r + 4) stars.push({ x, y, b: hash(k, 1, opts.seed + 4) });
    }
    return true;
  }

  function draw() {
    if (destroyed || !sampler || !image) return;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const t = animated() ? (now - start) / 1000 : 0;
    const phase = moonPhase(opts.date ?? new Date());
    const ink = parseColor(opts.color || getComputedStyle(canvas).color);

    // sunlight direction in view space (x right, y up, z toward the viewer)
    const i = phase.phaseAngle * DEG;
    const theta = phase.waxing ? Math.PI - i : Math.PI + i;
    const Lx = Math.sin(theta), Lz = -Math.cos(theta);

    // which way the surface is turned
    const sp = Number(opts.speed) || 0;
    let yaw = 0, pitch = 0;
    // a spin turns in whole-pixel steps: the surface moves one pixel at a time at the center,
    // instead of creeping between pixels, which makes 1-bit dots flicker and jump unevenly
    if (opts.drift === "spin") yaw = spinStep(t) / (S * 0.4);
    else if (opts.drift === "sway") {
      yaw = 7 * DEG * Math.sin(t * 0.21 * sp);
      pitch = 5 * DEG * Math.sin(t * 0.17 * sp + 1.1);
    }
    yaw += userYaw;
    pitch += userPitch;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), spn = Math.sin(pitch);
    const flip = opts.hemisphere === "south" ? -1 : 1;

    const data = image.data;
    data.fill(0);
    const R = S * 0.4, c = S / 2;

    for (let j = 0; j < S; j++) {
      for (let k = 0; k < S; k++) {
        const x = (flip * (k + 0.5 - c)) / R;
        const y = (flip * (c - j - 0.5)) / R;
        const d2 = x * x + y * y;
        if (d2 > 1) continue;
        const z = Math.sqrt(1 - d2);

        // view -> Moon-fixed (pitch about x, then yaw about y)
        const y1 = y * cp - z * spn;
        const z1 = y * spn + z * cp;
        const mx = x * cy + z1 * sy;
        const mz = -x * sy + z1 * cy;
        sampler(mx, y1, mz, out);

        // tilt the normal by the surface slope, in the Moon's own frame, then turn it back to the view
        let nx = x, ny = y, nz = z;
        if (out[1] || out[2]) {
          const h = Math.hypot(mx, mz) || 1;
          const ex = mz / h, ez = -mx / h; // local east
          const Nx = y1 * ez, Ny = mz * ex - mx * ez, Nz = -y1 * ex; // local north = n × east
          let ax = mx - out[1] * ex - out[2] * Nx;
          let ay = y1 - out[2] * Ny;
          let az = mz - out[1] * ez - out[2] * Nz;
          const len = Math.hypot(ax, ay, az);
          ax /= len; ay /= len; az /= len;
          // undo yaw, then pitch
          const vx = ax * cy - az * sy;
          const vz1 = ax * sy + az * cy;
          nx = vx;
          ny = ay * cp + vz1 * spn;
          nz = -ay * spn + vz1 * cp;
        }

        // Lommel–Seeliger reflectance: unlike a matte ball, the Moon stays evenly
        // bright up to its edge, which is why a full moon looks like a flat disc
        const mu0 = nx * Lx + nz * Lz; // sunlight angle
        const mu = Math.max(0.02, nz); // viewing angle
        const albedo = out[0];
        // the tone curve keeps the lit side solid in 1 bit; the gradient stays near the shadow line
        const light = mu0 > 0 ? albedo * Math.pow(Math.min(1, (2.5 * mu0) / (mu0 + mu)), 0.7) : albedo * 0.05;
        if (light > BAYER[(j & 3) * 4 + (k & 3)]) {
          const p = (j * S + k) * 4;
          data[p] = ink[0];
          data[p + 1] = ink[1];
          data[p + 2] = ink[2];
          data[p + 3] = 255;
        }
      }
    }

    for (const s of stars) {
      const flicker = t ? 0.5 + 0.5 * Math.sin(t * (0.6 + s.b * 1.8) + s.b * 40) : 1;
      const a = Math.round(255 * (0.25 + 0.55 * s.b) * flicker);
      if (a < 40) continue;
      const p = (s.y * S + s.x) * 4;
      data[p] = ink[0];
      data[p + 1] = ink[1];
      data[p + 2] = ink[2];
      data[p + 3] = a;
    }
    ctx.putImageData(image, 0, 0);

    const label = opts.label || `${phase.phaseName}, ${Math.round(phase.illumination * 100)}% lit`;
    if (label !== lastLabel) {
      canvas.setAttribute("aria-label", label);
      lastLabel = label;
    }
  }

  // A spin turns in whole-pixel steps (dots never creep between pixels, which flickers) and is
  // checked on every screen refresh, like a drag, so each step lands on time and it reads as smooth.
  const SPIN = 0.35; // radians a second at speed 1: a turn in about 18 seconds
  const spinStep = (t) => Math.floor(t * SPIN * (Number(opts.speed) || 0) * S * 0.4);
  let spinRaf = 0;

  function schedule() {
    clearInterval(timer);
    if (spinRaf) cancelAnimationFrame(spinRaf);
    spinRaf = 0;
    const moving = animated() && (opts.drift !== "none" || opts.stars > 0);
    const frame = 1000 / Math.max(1, Math.min(60, Number(opts.fps) || 9));
    if (moving && opts.drift === "spin" && typeof requestAnimationFrame === "function") {
      let last = -1, lastStep = -1;
      const loop = () => {
        spinRaf = requestAnimationFrame(loop);
        if (!visible || destroyed) return;
        const now = typeof performance !== "undefined" ? performance.now() : Date.now();
        const stepNow = spinStep((now - start) / 1000);
        // draw when it steps, or when the stars' next twinkle is due
        if (stepNow === lastStep && (!(opts.stars > 0) || now - last < frame)) return;
        lastStep = stepNow;
        last = now;
        draw();
      };
      spinRaf = requestAnimationFrame(loop);
      return;
    }
    // still moons redraw every 10 minutes so the phase stays current
    timer = setInterval(() => {
      if (visible && !(typeof document !== "undefined" && document.hidden)) draw();
    }, moving ? frame : 600_000);
  }

  async function loadSurface() {
    const key = typeof opts.surface === "object" ? opts.surface : `${opts.surface}|${opts.relief}`;
    if (key === surfaceKey) return;
    surfaceKey = key;
    const next = await resolveSurface(opts.surface, Number(opts.relief) || 0).catch((err) => {
      console.warn("dither-moon: the Moon's map failed to load, drawing a plain disc", err);
      return plainSurface;
    });
    if (key !== surfaceKey || destroyed) return;
    sampler = next;
    draw();
  }

  // ---- turning by hand ----
  const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  function step() {
    raf = 0;
    if (destroyed) return;
    const settleMs = Math.max(0, Number(opts.settle) || 0) * 1000;
    let busy = !!dragging;
    if (!dragging) {
      userYaw += velYaw;
      userPitch = Math.max(-1.4, Math.min(1.4, userPitch + velPitch));
      velYaw *= 0.92;
      velPitch *= 0.92;
      if (Math.abs(velYaw) + Math.abs(velPitch) > 1e-4) busy = true;
      else if (settleMs && nowMs() - lastTouch > settleMs && (userYaw || userPitch)) {
        // ease back to the side that faces Earth
        userYaw = wrapAngle(userYaw) * 0.9;
        userPitch *= 0.9;
        if (Math.abs(userYaw) + Math.abs(userPitch) < 1e-3) userYaw = userPitch = 0;
        else busy = true;
      } else if (settleMs && (userYaw || userPitch)) {
        busy = true; // waiting to settle
      }
    }
    draw();
    if (busy) raf = requestAnimationFrame(step);
  }
  const kick = () => {
    if (!raf && typeof requestAnimationFrame === "function") raf = requestAnimationFrame(step);
  };

  const turnBy = (dx, dy) => {
    // a drag across the whole Moon turns it about half a turn
    const flip = opts.hemisphere === "south" ? -1 : 1;
    const k = Math.PI / Math.max(60, canvas.getBoundingClientRect().width * 0.8);
    velYaw = -dx * k * flip;
    velPitch = -dy * k * flip;
    userYaw += velYaw;
    userPitch = Math.max(-1.4, Math.min(1.4, userPitch + velPitch));
    lastTouch = nowMs();
    kick();
  };
  const onDown = (e) => {
    if (!opts.interactive) return;
    dragging = { id: e.pointerId, x: e.clientX, y: e.clientY };
    velYaw = velPitch = 0;
    lastTouch = nowMs();
    canvas.setPointerCapture?.(e.pointerId);
    canvas.style.cursor = "grabbing";
    kick();
  };
  const onMove = (e) => {
    if (!dragging || e.pointerId !== dragging.id) return;
    const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
    dragging.x = e.clientX;
    dragging.y = e.clientY;
    turnBy(dx, dy);
  };
  const onUp = (e) => {
    if (!dragging || e.pointerId !== dragging.id) return;
    dragging = null;
    lastTouch = nowMs();
    canvas.style.cursor = opts.interactive ? "grab" : "";
    kick();
  };
  const onKey = (e) => {
    if (!opts.interactive) return;
    const d = { ArrowLeft: [-18, 0], ArrowRight: [18, 0], ArrowUp: [0, -18], ArrowDown: [0, 18] }[e.key];
    if (!d) return;
    e.preventDefault();
    turnBy(d[0], d[1]);
  };
  function applyInteractive() {
    if (opts.interactive) {
      canvas.style.cursor = "grab";
      canvas.style.touchAction = "pan-y";
      canvas.tabIndex = 0;
    } else {
      canvas.style.cursor = "";
      canvas.style.touchAction = "";
      canvas.removeAttribute("tabindex");
    }
  }
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("keydown", onKey);
  applyInteractive();

  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => setup() && draw()) : null;
  ro?.observe(box());
  const io =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(([e]) => {
          visible = e.isIntersecting;
        })
      : null;
  io?.observe(canvas);
  const onMotionPref = () => {
    schedule();
    draw();
  };
  reduce?.addEventListener?.("change", onMotionPref);

  setup();
  schedule();
  loadSurface();

  return {
    /** Change any option; unchanged options keep their values. */
    update(next = {}) {
      const prevBox = box();
      opts = { ...opts, ...next };
      if (box() !== prevBox && ro) {
        ro.unobserve(prevBox);
        ro.observe(box());
      }
      setup();
      schedule();
      applyInteractive();
      loadSurface();
      draw();
    },
    /** The phase currently shown. */
    get phase() {
      return moonPhase(opts.date ?? new Date());
    },
    destroy() {
      destroyed = true;
      clearInterval(timer);
      if (raf) cancelAnimationFrame(raf);
      if (spinRaf) cancelAnimationFrame(spinRaf);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("keydown", onKey);
      ro?.disconnect();
      io?.disconnect();
      reduce?.removeEventListener?.("change", onMotionPref);
    },
  };
}
