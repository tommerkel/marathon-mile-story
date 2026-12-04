export type Unit = "mi" | "km";

export const UNIT_METERS: Record<Unit, number> = { mi: 1609.344, km: 1000 };
export const MARATHON_METERS = 42195;

/** One reading along the race: metres covered and seconds since the start. */
export type Sample = { d: number; t: number };

export type Split = {
  label: string;
  seconds: number;
  meters: number;
  /** Seconds per mile or kilometre. */
  pace: number;
  /** The short last stretch after the final whole mile or kilometre. */
  partial: boolean;
};

/**
 * Watches rarely measure a marathon as exactly 42.195 km. When a recording is
 * close to marathon length, distances are scaled so the splits end at 26.2 / 42.2.
 */
export function marathonScale(totalMeters: number): number {
  if (totalMeters >= 41500 && totalMeters <= 43500) return MARATHON_METERS / totalMeters;
  return 1;
}

export function evenSamples(totalMeters: number, totalSeconds: number, steps = 400): Sample[] {
  const out: Sample[] = [];
  for (let i = 0; i <= steps; i++) {
    out.push({ d: (totalMeters * i) / steps, t: (totalSeconds * i) / steps });
  }
  return out;
}

function timeAt(samples: Sample[], d: number, from: number): { t: number; index: number } {
  let i = from;
  while (i < samples.length - 2 && (samples[i + 1]?.d ?? Infinity) < d) i++;
  const a = samples[i];
  const b = samples[i + 1];
  if (!a || !b) return { t: a?.t ?? 0, index: i };
  const span = b.d - a.d;
  const f = span <= 0 ? 1 : Math.min(1, Math.max(0, (d - a.d) / span));
  return { t: a.t + (b.t - a.t) * f, index: i };
}

export function computeSplits(samples: Sample[], unit: Unit): Split[] {
  const first = samples[0];
  const last = samples[samples.length - 1];
  if (!first || !last || samples.length < 2) return [];
  const step = UNIT_METERS[unit];
  const total = last.d - first.d;
  if (total <= 0 || last.t <= first.t) return [];

  let whole = Math.floor(total / step + 1e-9);
  let remainder = total - whole * step;
  // A sliver at the end belongs to the last whole split rather than a row of its own.
  if (remainder < step * 0.05) remainder = 0;
  if (whole === 0) {
    whole = 0;
    remainder = total;
  }

  const splits: Split[] = [];
  let prevT = first.t;
  let cursor = 0;
  for (let k = 1; k <= whole; k++) {
    const end = k === whole && remainder === 0 ? total : k * step;
    const r = timeAt(samples, first.d + end, cursor);
    cursor = r.index;
    const seconds = r.t - prevT;
    splits.push({ label: String(k), seconds, meters: step, pace: seconds, partial: false });
    prevT = r.t;
  }
  if (remainder > 0) {
    const seconds = last.t - prevT;
    splits.push({
      label: (total / step).toFixed(1),
      seconds,
      meters: remainder,
      pace: (seconds / remainder) * step,
      partial: true,
    });
  }
  return splits;
}

/** Index of the quickest whole mile or kilometre, or -1 when there is none. */
export function fastestIndex(splits: Split[]): number {
  let best = -1;
  let bestPace = Infinity;
  splits.forEach((s, i) => {
    if (!s.partial && s.pace < bestPace) {
      bestPace = s.pace;
      best = i;
    }
  });
  return best;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Reads "3:28:14" (or "45:10") into seconds; null when it is not a time. */
export function parseClock(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length < 2 || parts.length > 3) return null;
  const nums = parts.map((p) => (/^\d{1,2}$/.test(p) ? Number(p) : NaN));
  if (nums.some((n) => Number.isNaN(n))) return null;
  const [a = 0, b = 0, c = 0] = nums;
  if (parts.length === 3) return b < 60 && c < 60 ? a * 3600 + b * 60 + c : null;
  return b < 60 ? a * 60 + b : null;
}

/** A runner's note on one split, such as "Water break" on mile 18. */
export type Moment = { id: number; unit: Unit; split: number; text: string };

export const MOMENT_MAX_LENGTH = 24;

/**
 * One note per split for the unit on the poster. Notes written against miles stay
 * with miles and do not move onto kilometres, because the numbers mean different places.
 */
export function notesForSplits(moments: Moment[], unit: Unit, count: number): string[] {
  const notes = Array.from({ length: count }, () => "");
  for (const m of moments) {
    const text = m.text.trim().slice(0, MOMENT_MAX_LENGTH);
    if (m.unit === unit && m.split >= 0 && m.split < count && text) notes[m.split] = text;
  }
  return notes;
}
