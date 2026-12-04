import type { RoutePoint } from "./race-file";
import type { Split } from "./splits";

export type Palette = {
  id: string;
  name: string;
  tone: "dark" | "light";
  bg: string;
  ink: string;
  accent: string;
};

export const PALETTES: Palette[] = [
  { id: "blue-night", name: "Blue Night", tone: "dark", bg: "#2450d4", ink: "#f4efe4", accent: "#f5a23c" },
  { id: "signal-orange", name: "Signal Orange", tone: "dark", bg: "#e4502a", ink: "#f8f0e0", accent: "#1c1a18" },
  { id: "pine", name: "Pine", tone: "dark", bg: "#1d4637", ink: "#f1ead9", accent: "#f0b545" },
  { id: "asphalt", name: "Asphalt", tone: "dark", bg: "#1b1f1d", ink: "#f1ece0", accent: "#ff5630" },
  { id: "plum", name: "Plum", tone: "dark", bg: "#4b2346", ink: "#f6e9de", accent: "#ff8f5a" },
  { id: "paper", name: "Paper", tone: "light", bg: "#eee7d8", ink: "#1b1a18", accent: "#e2452a" },
  { id: "fog", name: "Fog", tone: "light", bg: "#dde2e4", ink: "#1c2a48", accent: "#e4502a" },
  { id: "butter", name: "Butter", tone: "light", bg: "#f2e2a4", ink: "#1f2f52", accent: "#d8452a" },
  { id: "blush", name: "Blush", tone: "light", bg: "#f1d3cb", ink: "#3a1d2c", accent: "#2450d4" },
];

export type PosterFormat = { id: string; label: string; width: number; height: number };

export const FORMATS: PosterFormat[] = [
  { id: "poster", label: "Poster 3:4", width: 3000, height: 4000 },
  { id: "post", label: "Post 4:5", width: 2400, height: 3000 },
  { id: "story", label: "Story 9:16", width: 2160, height: 3840 },
];

export type PosterModel = {
  title: string;
  name: string;
  time: string;
  footer: string;
  footerSub: string;
  /** Big figure in the bottom corner, such as "26.2 MI". */
  distance: string;
  splits: Split[];
  fastest: number;
  /** Labels on the bars; one per split. */
  splitLabels: string[];
  showTimes: boolean;
  showFastest: boolean;
  distress: boolean;
  route: RoutePoint[] | null;
  /** Stretch of the course, in metres, covered by the fastest split. */
  fastestRange: [number, number] | null;
  palette: Palette;
};

export const POSTER_FONTS = ["300 40px Archivo", "500 40px Archivo", "600 40px Archivo", "900 40px Archivo"];

const FAMILY = "Archivo, 'Helvetica Neue', Arial, sans-serif";

function font(weight: number, size: number): string {
  return `${weight} ${size}px ${FAMILY}`;
}

function mulberry(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let noiseTile: HTMLCanvasElement | null = null;

function getNoiseTile(): HTMLCanvasElement {
  if (noiseTile) return noiseTile;
  const size = 320;
  const tile = document.createElement("canvas");
  tile.width = size;
  tile.height = size;
  const c = tile.getContext("2d");
  if (!c) return tile;
  const rand = mulberry(26219);
  const img = c.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const hit = rand() < 0.11;
    img.data[i * 4 + 3] = hit ? 50 + Math.floor(rand() * 205) : 0;
  }
  c.putImageData(img, 0, 0);
  c.fillStyle = "#000";
  for (let i = 0; i < 150; i++) {
    c.globalAlpha = 0.35 + rand() * 0.65;
    c.beginPath();
    c.ellipse(rand() * size, rand() * size, 0.6 + rand() * 2.4, 0.6 + rand() * 1.8, rand() * 3, 0, Math.PI * 2);
    c.fill();
  }
  noiseTile = tile;
  return tile;
}

function fillNoise(g: CanvasRenderingContext2D, W: number, H: number, scale: number, alpha: number) {
  const pattern = g.createPattern(getNoiseTile(), "repeat");
  if (!pattern) return;
  pattern.setTransform(new DOMMatrix().scale(scale));
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = pattern;
  g.fillRect(0, 0, W, H);
  g.restore();
}

function drawBar(g: CanvasRenderingContext2D, x: number, yc: number, len: number, h: number) {
  const top = yc - h / 2;
  const solid = len * 0.36;
  g.save();
  g.beginPath();
  g.rect(x, top, len, h);
  g.clip();
  g.fillRect(x, top, solid, h);
  const s = h / 3;
  const stepX = s * 0.87;
  const fade = len - solid;
  g.beginPath();
  let col = 0;
  for (let cx = x + solid; cx < x + len + s; cx += stepX, col++) {
    const p = Math.min(1, (cx - (x + solid)) / fade);
    const r = s * 0.7 * Math.pow(1 - p, 0.75);
    if (r < s * 0.04) continue;
    const off = col % 2 === 0 ? 0 : s / 2;
    for (let j = -1; j < 4; j++) {
      const cy = top + s * (j + 0.5) + off;
      g.moveTo(cx + r, cy);
      g.arc(cx, cy, r, 0, Math.PI * 2);
    }
  }
  g.fill();
  g.restore();
}

function drawRoute(
  g: CanvasRenderingContext2D,
  m: PosterModel,
  box: { x: number; y: number; w: number; h: number },
  u: number,
) {
  const route = m.route;
  if (!route || route.length < 2) return;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of route) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const pad = 10 * u;
  const rw = Math.max(maxX - minX, 1e-9);
  const rh = Math.max(maxY - minY, 1e-9);
  const k = Math.min((box.w - pad * 2) / rw, (box.h - pad * 2) / rh);
  // Sits against the right edge, centred top to bottom.
  const ox = box.x + box.w - pad - rw * k;
  const oy = box.y + (box.h - rh * k) / 2;
  const px = (p: RoutePoint) => ox + (p.x - minX) * k;
  const py = (p: RoutePoint) => oy + (p.y - minY) * k;

  g.lineJoin = "round";
  g.lineCap = "round";
  g.strokeStyle = m.palette.ink;
  g.lineWidth = 3.4 * u;
  g.beginPath();
  route.forEach((p, i) => (i === 0 ? g.moveTo(px(p), py(p)) : g.lineTo(px(p), py(p))));
  g.stroke();

  if (m.showFastest && m.fastestRange) {
    const [from, to] = m.fastestRange;
    const seg = route.filter((p) => p.d >= from && p.d <= to);
    if (seg.length > 1) {
      // Cut the base line away first so the accent is not mixed with ink underneath.
      g.save();
      g.globalCompositeOperation = "destination-out";
      g.lineWidth = 6 * u;
      g.beginPath();
      seg.forEach((p, i) => (i === 0 ? g.moveTo(px(p), py(p)) : g.lineTo(px(p), py(p))));
      g.stroke();
      g.restore();
      g.strokeStyle = m.palette.accent;
      g.lineWidth = 6 * u;
      g.beginPath();
      seg.forEach((p, i) => (i === 0 ? g.moveTo(px(p), py(p)) : g.lineTo(px(p), py(p))));
      g.stroke();
    }
  }

  const start = route[0];
  const end = route[route.length - 1];
  if (!start || !end) return;
  // Finish: solid dot. Start: open ring.
  g.fillStyle = m.palette.ink;
  g.beginPath();
  g.arc(px(end), py(end), 8 * u, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.arc(px(start), py(start), 8 * u, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.strokeStyle = m.palette.ink;
  g.lineWidth = 3 * u;
  g.beginPath();
  g.arc(px(start), py(start), 6.5 * u, 0, Math.PI * 2);
  g.stroke();
}

function drawInk(g: CanvasRenderingContext2D, W: number, H: number, m: PosterModel) {
  const u = W / 1000;
  const mx = 92 * u;
  const innerW = W - mx * 2;
  const right = mx + innerW;
  const { ink, accent } = m.palette;
  g.fillStyle = ink;
  g.textBaseline = "alphabetic";

  // Title
  const top = Math.max(96 * u, H * 0.068);
  const title = m.title.toUpperCase();
  let ts = 172 * u;
  g.font = font(900, ts);
  g.letterSpacing = `${-0.02 * ts}px`;
  const tw = g.measureText(title).width;
  if (tw > innerW) {
    ts *= innerW / tw;
    g.font = font(900, ts);
    g.letterSpacing = `${-0.02 * ts}px`;
  }
  const titleBase = top + ts * 0.72;
  g.textAlign = "left";
  g.fillText(title, mx - ts * 0.04, titleBase);
  g.letterSpacing = "0px";

  // Vertical budget
  const hasRoute = !!m.route && m.route.length > 1;
  const n = m.splits.length;
  const bottom = H - Math.max(84 * u, H * 0.058);
  const footerTop = bottom - 62 * u;
  const headerTop = titleBase + 34 * u;
  const minHeader = hasRoute ? 215 * u : 112 * u;
  const gap = 46 * u;
  const avail = footerTop - gap - (headerTop + minHeader + gap);
  const rowH = n > 0 ? Math.min(30 * u, avail / n) : 0;
  const extra = Math.max(0, avail - rowH * n);
  const grow = hasRoute ? Math.min(extra, n > 0 ? 340 * u : extra) : Math.min(extra * 0.25, 50 * u);
  const headerH = minHeader + grow;
  const slack = extra - grow;
  const rowsTop = headerTop + headerH + gap + slack * 0.4;

  // Header: name and finish time, with the course beside them when there is one
  const nameSize = 44 * u;
  const timeSize = (hasRoute ? 104 : 112) * u;
  g.font = font(500, nameSize);
  g.fillText(m.name, mx, headerTop + nameSize * 0.78);
  g.font = font(300, timeSize);
  g.letterSpacing = `${-0.03 * timeSize}px`;
  if (hasRoute) {
    g.fillText(m.time, mx - timeSize * 0.03, headerTop + headerH);
    g.letterSpacing = "0px";
    drawRoute(g, m, { x: mx + innerW * 0.5, y: headerTop, w: innerW * 0.5, h: headerH }, u);
    g.fillStyle = ink;
  } else {
    g.textAlign = "right";
    g.fillText(m.time, right, headerTop + headerH);
    g.textAlign = "left";
    g.letterSpacing = "0px";
  }

  // Splits
  if (n > 0) {
    const fs = Math.min(rowH * 0.52, 12.5 * u);
    const barX = mx + 54 * u;
    const barMax = innerW - 54 * u - (m.showTimes ? 60 * u : 0);
    const barH = rowH * 0.5;
    const whole = m.splits.filter((s) => !s.partial);
    const ref = whole.length > 0 ? whole : m.splits;
    const slow = Math.max(...ref.map((s) => s.pace));
    const fast = Math.min(...ref.map((s) => s.pace));
    m.splits.forEach((s, i) => {
      const yc = rowsTop + (i + 0.5) * rowH;
      const norm = slow - fast < 0.5 ? 0.65 : Math.min(1, Math.max(0, (slow - s.pace) / (slow - fast)));
      const len = barMax * (0.26 + 0.74 * norm);
      g.fillStyle = m.showFastest && i === m.fastest ? accent : ink;
      g.font = font(600, fs);
      g.textBaseline = "middle";
      g.fillText(s.label, mx, yc + fs * 0.06);
      drawBar(g, barX, yc, len, barH);
      if (m.showTimes) {
        g.font = font(500, fs);
        g.fillText(m.splitLabels[i] ?? "", barX + len + 10 * u, yc + fs * 0.06);
      }
    });
    g.textBaseline = "alphabetic";
    g.fillStyle = ink;
  }

  // Footer
  g.fillRect(mx, footerTop, innerW, 1.6 * u);
  g.font = font(600, 13.5 * u);
  g.letterSpacing = `${0.7 * u}px`;
  g.fillText(m.footer.toUpperCase(), mx, footerTop + 31 * u);
  g.save();
  g.globalAlpha = 0.72;
  g.font = font(500, 12 * u);
  g.fillText(m.footerSub.toUpperCase(), mx, footerTop + 53 * u);
  g.restore();
  g.letterSpacing = "0px";
  g.font = font(900, 40 * u);
  g.textAlign = "right";
  g.fillText(m.distance.toUpperCase(), right, footerTop + 56 * u);
  g.textAlign = "left";
}

/** Draws the whole poster. The on-screen preview and the PNG export both come from here. */
export function drawPoster(canvas: HTMLCanvasElement, W: number, H: number, m: PosterModel) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const u = W / 1000;

  const layer = document.createElement("canvas");
  layer.width = W;
  layer.height = H;
  const g = layer.getContext("2d");
  if (!g) return;
  drawInk(g, W, H, m);
  if (m.distress) {
    g.globalCompositeOperation = "destination-out";
    fillNoise(g, W, H, u * 1.15, 0.48);
    fillNoise(g, W, H, u * 4.3, 0.22);
    g.globalCompositeOperation = "source-over";
  }

  ctx.fillStyle = m.palette.bg;
  ctx.fillRect(0, 0, W, H);
  if (m.distress) fillNoise(ctx, W, H, u * 1.7, 0.07);
  ctx.drawImage(layer, 0, 0);
}
