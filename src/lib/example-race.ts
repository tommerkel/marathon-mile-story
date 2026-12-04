import type { Track, TrackPoint } from "./race-file";
import { MARATHON_METERS } from "./splits";

// A made-up course and made-up pacing, shown only until a real race file is added.
const CONTROL: [number, number][] = [
  [0, 0], [1.6, 1.1], [3.4, 0.9], [4.6, 2.3], [4.1, 4.2], [5.6, 5.4], [7.6, 5.0],
  [8.6, 3.4], [8.1, 1.6], [9.4, 0.2], [8.6, -1.6], [6.6, -1.9], [5.4, -0.8],
  [4.2, -2.2], [2.4, -2.6], [1.1, -1.5], [0.4, -0.5],
];

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
}

export function exampleTrack(): Track {
  const at = (i: number): [number, number] =>
    CONTROL[Math.min(CONTROL.length - 1, Math.max(0, i))] ?? [0, 0];
  const xy: [number, number][] = [];
  for (let i = 0; i < CONTROL.length - 1; i++) {
    for (let s = 0; s < 40; s++) {
      const t = s / 40;
      const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      xy.push([catmull(a[0], b[0], c[0], e[0], t), catmull(a[1], b[1], c[1], e[1], t)]);
    }
  }
  xy.push(at(CONTROL.length - 1));

  const lengths: number[] = [0];
  for (let i = 1; i < xy.length; i++) {
    const a = xy[i - 1] ?? [0, 0];
    const b = xy[i] ?? [0, 0];
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths[lengths.length - 1] ?? 1;
  const scale = MARATHON_METERS / total;
  const basePace = 12494 / MARATHON_METERS; // seconds per metre for 3:28:14

  const points: TrackPoint[] = [];
  let t = 0;
  xy.forEach(([x, y], i) => {
    const d = (lengths[i] ?? 0) * scale;
    const prevD = i === 0 ? 0 : (lengths[i - 1] ?? 0) * scale;
    const km = d / 1000;
    const wobble =
      1 + 0.022 * Math.sin(km * 1.9) + 0.016 * Math.sin(km * 0.73 + 1.2) + 0.012 * Math.cos(km * 3.1);
    t += (d - prevD) * basePace * wobble;
    points.push({ lat: y / 111, lon: x / 111, d, t });
  });
  const seconds = 12494;
  const fix = seconds / t;
  for (const p of points) p.t = (p.t ?? 0) * fix;

  return { points, hasTime: true, hasRoute: true, distance: MARATHON_METERS, seconds, date: null };
}
