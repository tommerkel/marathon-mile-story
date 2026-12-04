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

/** Share of the height, top and bottom, that apps cover with their own buttons and captions. */
export type SafeArea = { top: number; bottom: number };

export type PosterFormat = {
  id: string;
  label: string;
  width: number;
  height: number;
  safe?: SafeArea | undefined;
};

export const FORMATS: PosterFormat[] = [
  { id: "poster", label: "Poster 3:4", width: 3000, height: 4000 },
  { id: "post", label: "Post 4:5", width: 2400, height: 3000 },
  { id: "story", label: "Story 9:16", width: 2160, height: 3840, safe: { top: 0.14, bottom: 0.18 } },
];

/** How the route and the splits share the poster. */
export type PosterLayout = "splits" | "balanced" | "route" | "backdrop";

export const LAYOUTS: { id: PosterLayout; label: string; hint: string }[] = [
  { id: "splits", label: "Splits first", hint: "Tall splits, small route beside your time" },
  { id: "balanced", label: "Half and half", hint: "Route across the middle, splits below" },
  { id: "route", label: "Route first", hint: "Big route, splits in two short columns" },
  { id: "backdrop", label: "Route behind", hint: "Large see-through route behind the splits" },
];

/** A city silhouette traced to one SVG path, drawn y-up from its baseline, `w` by `h` units. */
export type Skyline = { w: number; h: number; d: string };

export type PhotoStrength = "subtle" | "balanced" | "strong";

/** How much of the poster colour is laid over the photo; more keeps the text easier to read. */
export const PHOTO_WASH: Record<PhotoStrength, number> = { subtle: 0.8, balanced: 0.64, strong: 0.46 };

export type PosterPhoto = {
  image: CanvasImageSource;
  width: number;
  height: number;
  strength: PhotoStrength;
};

/** The middle part of a photo that fills a `W` by `H` poster without stretching it. */
export function coverCrop(
  photoW: number,
  photoH: number,
  W: number,
  H: number,
): { x: number; y: number; w: number; h: number } {
  const scale = Math.max(W / photoW, H / photoH);
  const w = W / scale;
  const h = H / scale;
  return { x: (photoW - w) / 2, y: (photoH - h) / 2, w, h };
}

/** Where things landed on the last drawing, as fractions of the width and height. */
export type PosterGeometry = { rows: { x: number; y: number }[] };

/** Height the skyline takes at the bottom edge of a poster `W` wide. */
export function skylineHeight(W: number, skyline: Skyline | null): number {
  if (!skyline || skyline.w <= 0) return 0;
  return Math.min((W * skyline.h) / skyline.w, W * 0.24);
}

/** Top and bottom edge of everything drawn in ink; only the background colour goes beyond. */
export function contentBounds(W: number, H: number, safe?: SafeArea): { top: number; bottom: number } {
  const u = W / 1000;
  return {
    top: Math.max(96 * u, H * 0.068, safe ? H * safe.top : 0),
    bottom: H - Math.max(84 * u, H * 0.058, safe ? H * safe.bottom : 0),
  };
}

export type PosterModel = {
  title: string;
  name: string;
  /** Race number; empty when the runner gave none. */
  bib: string;
  time: string;
  footer: string;
  footerSub: string;
  /** Big figure in the bottom corner, such as "26.2 MI". */
  distance: string;
  splits: Split[];
  fastest: number;
  /** Labels on the bars; one per split. */
  splitLabels: string[];
  /** Runner's note per split ("Water break"); empty where there is none. */
  notes: string[];
  layout: PosterLayout;
  safe: SafeArea | undefined;
  /** No background colour: the PNG keeps only the ink, to sit on a photo. */
  transparent: boolean;
  /** Runs along the bottom edge, across the whole width. */
  skyline: Skyline | null;
  /** The runner's own picture, filling the poster behind everything in the poster's colour. */
  photo: PosterPhoto | null;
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

function drawBar(
  g: CanvasRenderingContext2D,
  x: number,
  yc: number,
  len: number,
  h: number,
  solidLen?: number,
) {
  const top = yc - h / 2;
  const solid = Math.min(len, solidLen ?? len * 0.36);
  g.save();
  g.beginPath();
  g.rect(x, top, len, h);
  g.clip();
  g.fillRect(x, top, solid, h);
  const s = h / 3;
  const stepX = s * 0.87;
  const fade = Math.max(len - solid, 1e-6);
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
  align: "right" | "center",
  weight: number,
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
  const pad = 10 * u * weight;
  const rw = Math.max(maxX - minX, 1e-9);
  const rh = Math.max(maxY - minY, 1e-9);
  const k = Math.min((box.w - pad * 2) / rw, (box.h - pad * 2) / rh);
  const ox = align === "right" ? box.x + box.w - pad - rw * k : box.x + (box.w - rw * k) / 2;
  const oy = box.y + (box.h - rh * k) / 2;
  const px = (p: RoutePoint) => ox + (p.x - minX) * k;
  const py = (p: RoutePoint) => oy + (p.y - minY) * k;

  g.lineJoin = "round";
  g.lineCap = "round";
  g.strokeStyle = m.palette.ink;
  g.lineWidth = 3.4 * u * weight;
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
      g.lineWidth = 6 * u * weight;
      g.beginPath();
      seg.forEach((p, i) => (i === 0 ? g.moveTo(px(p), py(p)) : g.lineTo(px(p), py(p))));
      g.stroke();
      g.restore();
      g.strokeStyle = m.palette.accent;
      g.lineWidth = 6 * u * weight;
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
  g.arc(px(end), py(end), 8 * u * weight, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.arc(px(start), py(start), 8 * u * weight, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.strokeStyle = m.palette.ink;
  g.lineWidth = 3 * u * weight;
  g.beginPath();
  g.arc(px(start), py(start), 6.5 * u * weight, 0, Math.PI * 2);
  g.stroke();
}

/** One column of split rows: label, bar, time and, where the runner wrote one, a note. */
function drawRows(
  g: CanvasRenderingContext2D,
  m: PosterModel,
  u: number,
  col: { x: number; w: number; top: number; rowH: number; from: number; to: number; labelW: number },
  pace: { slow: number; fast: number },
  rows: { x: number; y: number }[],
) {
  const { ink, accent } = m.palette;
  const { rowH } = col;
  const fs = Math.min(rowH * 0.52, 12.5 * u);
  const timeW = m.showTimes ? Math.max(48 * u, fs * 4.8) : 0;
  const barX = col.x + col.labelW;
  const barMax = col.w - col.labelW - timeW;
  const barH = rowH * 0.5;
  const colRight = col.x + col.w;
  g.textAlign = "left";
  for (let i = col.from; i < col.to; i++) {
    const s = m.splits[i];
    if (!s) continue;
    const yc = col.top + (i - col.from + 0.5) * rowH;
    rows[i] = { x: barX, y: yc };
    const norm =
      pace.slow - pace.fast < 0.5
        ? 0.65
        : Math.min(1, Math.max(0, (pace.slow - s.pace) / (pace.slow - pace.fast)));
    const len = barMax * (0.26 + 0.74 * norm);
    g.fillStyle = m.showFastest && i === m.fastest ? accent : ink;
    g.textBaseline = "middle";
    g.letterSpacing = "0px";
    g.font = font(600, fs);
    g.fillText(s.label, col.x, yc + fs * 0.06);

    const note = (m.notes[i] ?? "").trim().toUpperCase();
    const after = barX + len + 10 * u;
    if (!note) {
      drawBar(g, barX, yc, len, barH);
    } else {
      // A split with a note gets a taller bar, and the note is cut out of it.
      const h = rowH * 0.84;
      const padN = h * 0.42;
      let ns = h * 0.6;
      const room = len - padN * 2;
      g.font = font(600, ns);
      g.letterSpacing = `${0.05 * ns}px`;
      let nw = g.measureText(note).width;
      if (nw > room && nw * 0.78 <= room) {
        ns *= room / nw;
        g.font = font(600, ns);
        g.letterSpacing = `${0.05 * ns}px`;
        nw = g.measureText(note).width;
      }
      if (nw <= room + 0.5) {
        drawBar(g, barX, yc, len, h, Math.max(len * 0.36, nw + padN * 2.4));
        g.save();
        g.globalCompositeOperation = "destination-out";
        g.font = font(600, ns);
        g.letterSpacing = `${0.05 * ns}px`;
        g.fillText(note, barX + padN, yc + ns * 0.07);
        g.restore();
      } else {
        // Too long for this bar: the note follows the time instead.
        drawBar(g, barX, yc, len, h);
        g.letterSpacing = "0px";
        g.font = font(500, fs);
        const tw = m.showTimes ? g.measureText(m.splitLabels[i] ?? "").width + 12 * u : 0;
        const nx = after + tw;
        let os = Math.min(ns, fs * 1.05);
        g.font = font(600, os);
        g.letterSpacing = `${0.05 * os}px`;
        const ow = g.measureText(note).width;
        const space = colRight - nx;
        if (ow > space) {
          os *= space / ow;
          g.font = font(600, os);
          g.letterSpacing = `${0.05 * os}px`;
        }
        g.fillText(note, nx, yc + os * 0.07);
      }
      g.letterSpacing = "0px";
    }
    if (m.showTimes) {
      g.font = font(500, fs);
      g.fillText(m.splitLabels[i] ?? "", after, yc + fs * 0.06);
    }
  }
  g.textBaseline = "alphabetic";
  g.fillStyle = ink;
}

function drawInk(g: CanvasRenderingContext2D, W: number, H: number, m: PosterModel): PosterGeometry {
  const u = W / 1000;
  const mx = 92 * u;
  const innerW = W - mx * 2;
  const right = mx + innerW;
  const { ink } = m.palette;
  const bounds = contentBounds(W, H, m.safe);
  const top = bounds.top;
  // The skyline is decoration: it may sit in the safe area, and pushes the text up only when taller.
  const skyH = skylineHeight(W, m.skyline);
  const bottom = skyH > 0 ? Math.min(bounds.bottom, H - skyH - 34 * u) : bounds.bottom;
  const rows: { x: number; y: number }[] = [];
  g.fillStyle = ink;
  g.textBaseline = "alphabetic";

  // Title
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
  const layout: PosterLayout = hasRoute ? m.layout : "splits";
  const beside = hasRoute && layout === "splits";
  const n = m.splits.length;
  const footerTop = bottom - 62 * u;
  const headerTop = titleBase + 34 * u;
  const minHeader = beside ? 215 * u : 112 * u;
  const gap = 46 * u;
  const avail = footerTop - gap - (headerTop + minHeader + gap);

  let headerH = minHeader;
  let rowH = 0;
  let rowsTop = 0;
  let cols = 1;
  let routeBox: { x: number; y: number; w: number; h: number } | null = null;
  let backdropBox: { x: number; y: number; w: number; h: number } | null = null;

  if (layout === "backdrop") {
    rowH = n > 0 ? Math.min(30 * u, avail / n) : 0;
    const extra = Math.max(0, avail - rowH * n);
    rowsTop = headerTop + headerH + gap + extra * 0.4;
    const y = headerTop + headerH + gap * 0.4;
    backdropBox = { x: mx, y, w: innerW, h: footerTop - gap * 0.4 - y };
  } else if (layout === "splits") {
    rowH = n > 0 ? Math.min(30 * u, avail / n) : 0;
    const extra = Math.max(0, avail - rowH * n);
    const grow = hasRoute ? Math.min(extra, n > 0 ? 340 * u : extra) : Math.min(extra * 0.25, 50 * u);
    headerH = minHeader + grow;
    rowsTop = headerTop + headerH + gap + (extra - grow) * 0.4;
    if (hasRoute) routeBox = { x: mx + innerW * 0.5, y: headerTop, w: innerW * 0.5, h: headerH };
  } else {
    // The route gets its own band across the poster; the splits take the share below it.
    const share = layout === "balanced" ? 0.58 : 0.33;
    cols = layout === "route" ? 2 : 1;
    let perCol = Math.ceil(n / cols);
    const budget = n > 0 ? (avail - gap) * share : 0;
    if (cols === 1 && n > 0 && budget / perCol < 12 * u) {
      cols = 2;
      perCol = Math.ceil(n / 2);
    }
    rowH = n > 0 ? Math.min((cols === 2 ? 24 : 30) * u, budget / perCol) : 0;
    const routeH = avail - rowH * perCol - (n > 0 ? gap : 0);
    routeBox = { x: mx, y: headerTop + headerH + gap, w: innerW, h: routeH };
    rowsTop = routeBox.y + routeH + gap;
  }

  // Header: name, bib and finish time
  const nameSize = 44 * u;
  const timeSize = (beside ? 104 : 112) * u;
  g.font = font(500, nameSize);
  g.fillText(m.name, mx, headerTop + nameSize * 0.78);
  if (m.bib) {
    const bs = 17 * u;
    const boxTop = headerTop + nameSize * 0.78 + 15 * u;
    const boxH = 31 * u;
    g.font = font(600, bs);
    g.letterSpacing = `${0.12 * bs}px`;
    const label = `BIB ${m.bib.toUpperCase()}`;
    const lw = g.measureText(label).width;
    g.lineWidth = 1.8 * u;
    g.strokeStyle = ink;
    g.strokeRect(mx + 0.9 * u, boxTop, lw + 20 * u, boxH);
    g.textBaseline = "middle";
    g.fillText(label, mx + 11 * u, boxTop + boxH / 2 + bs * 0.07);
    g.textBaseline = "alphabetic";
    g.letterSpacing = "0px";
  }
  g.font = font(300, timeSize);
  g.letterSpacing = `${-0.03 * timeSize}px`;
  if (beside) {
    g.fillText(m.time, mx - timeSize * 0.03, headerTop + headerH);
  } else {
    g.textAlign = "right";
    g.fillText(m.time, right, headerTop + headerH);
    g.textAlign = "left";
  }
  g.letterSpacing = "0px";
  if (routeBox) {
    drawRoute(g, m, routeBox, u, beside ? "right" : "center", beside ? 1 : 1.35);
    g.fillStyle = ink;
  }

  if (backdropBox) {
    // Drawn on its own sheet first so the whole route fades evenly, then laid under the splits.
    const sheet = document.createElement("canvas");
    sheet.width = W;
    sheet.height = H;
    const sg = sheet.getContext("2d");
    if (sg) {
      drawRoute(sg, m, backdropBox, u, "center", 2.1);
      g.save();
      g.globalAlpha = 0.5;
      g.drawImage(sheet, 0, 0);
      g.restore();
    }
    g.fillStyle = ink;
  }

  // Splits
  if (n > 0) {
    const whole = m.splits.filter((s) => !s.partial);
    const ref = whole.length > 0 ? whole : m.splits;
    const pace = {
      slow: Math.max(...ref.map((s) => s.pace)),
      fast: Math.min(...ref.map((s) => s.pace)),
    };
    if (cols === 1) {
      drawRows(g, m, u, { x: mx, w: innerW, top: rowsTop, rowH, from: 0, to: n, labelW: 54 * u }, pace, rows);
    } else {
      const colGap = 44 * u;
      const cw = (innerW - colGap) / 2;
      const half = Math.ceil(n / 2);
      const labelW = 42 * u;
      drawRows(g, m, u, { x: mx, w: cw, top: rowsTop, rowH, from: 0, to: half, labelW }, pace, rows);
      drawRows(g, m, u, { x: mx + cw + colGap, w: cw, top: rowsTop, rowH, from: half, to: n, labelW }, pace, rows);
    }
  }

  // Footer
  g.fillStyle = ink;
  g.textAlign = "left";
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

  if (m.skyline && skyH > 0) {
    const sky = m.skyline;
    g.save();
    g.translate(-1, H - skyH);
    g.scale((W + 2) / sky.w, skyH / sky.h);
    g.translate(0, sky.h);
    g.scale(1, -1);
    g.fill(new Path2D(sky.d));
    g.restore();
  }

  return { rows: rows.map((r) => ({ x: r.x / W, y: r.y / H })) };
}

/** Draws the whole poster. The on-screen preview and the PNG export both come from here. */
export function drawPoster(
  canvas: HTMLCanvasElement,
  W: number,
  H: number,
  m: PosterModel,
): PosterGeometry {
  const none: PosterGeometry = { rows: [] };
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return none;
  const u = W / 1000;

  const layer = document.createElement("canvas");
  layer.width = W;
  layer.height = H;
  const g = layer.getContext("2d");
  if (!g) return none;
  const geometry = drawInk(g, W, H, m);
  if (m.distress) {
    g.globalCompositeOperation = "destination-out";
    fillNoise(g, W, H, u * 1.15, 0.48);
    fillNoise(g, W, H, u * 4.3, 0.22);
    g.globalCompositeOperation = "source-over";
  }

  if (!m.transparent) {
    ctx.fillStyle = m.palette.bg;
    ctx.fillRect(0, 0, W, H);
    if (m.photo && m.photo.width > 0 && m.photo.height > 0) {
      const c = coverCrop(m.photo.width, m.photo.height, W, H);
      ctx.drawImage(m.photo.image, c.x, c.y, c.w, c.h, 0, 0, W, H);
      // Recolour the photo in the poster colour, then wash it so the print stays readable.
      ctx.globalCompositeOperation = "color";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = PHOTO_WASH[m.photo.strength];
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    if (m.distress) fillNoise(ctx, W, H, u * 1.7, 0.07);
  }
  ctx.drawImage(layer, 0, 0);
  return geometry;
}
