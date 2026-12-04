export type TrackPoint = {
  lat: number | null;
  lon: number | null;
  /** Metres from the start. */
  d: number;
  /** Seconds from the start; null when the file has no timing. */
  t: number | null;
};

export type Track = {
  points: TrackPoint[];
  hasTime: boolean;
  hasRoute: boolean;
  distance: number;
  seconds: number | null;
  /** Race day as yyyy-mm-dd, in the local time of the course. */
  date: string | null;
};

type Raw = { lat: number | null; lon: number | null; ms: number | null; dist: number | null };

function haversine(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371008.8;
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function num(text: string | null | undefined): number | null {
  if (text == null || text.trim() === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

function ms(text: string | null | undefined): number | null {
  if (!text) return null;
  const n = Date.parse(text.trim());
  return Number.isNaN(n) ? null : n;
}

function childText(el: Element, name: string): string | null {
  return el.getElementsByTagName(name)[0]?.textContent ?? null;
}

function readGpx(doc: Document): Raw[] {
  let nodes = Array.from(doc.getElementsByTagName("trkpt"));
  if (nodes.length === 0) nodes = Array.from(doc.getElementsByTagName("rtept"));
  return nodes.map((el) => ({
    lat: num(el.getAttribute("lat")),
    lon: num(el.getAttribute("lon")),
    ms: ms(childText(el, "time")),
    dist: null,
  }));
}

function readTcx(doc: Document): Raw[] {
  return Array.from(doc.getElementsByTagName("Trackpoint")).map((el) => ({
    lat: num(childText(el, "LatitudeDegrees")),
    lon: num(childText(el, "LongitudeDegrees")),
    ms: ms(childText(el, "Time")),
    dist: num(childText(el, "DistanceMeters")),
  }));
}

export class RaceFileError extends Error {}

export function parseRaceFile(text: string, fileName: string): Track {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) {
    throw new RaceFileError("We couldn't read that file. Please add a GPX or TCX file.");
  }
  const isTcx =
    doc.getElementsByTagName("Trackpoint").length > 0 || fileName.toLowerCase().endsWith(".tcx");
  let raw = isTcx ? readTcx(doc) : readGpx(doc);

  const located = raw.filter((p) => p.lat != null && p.lon != null);
  const hasRoute = located.length >= 2 && located.length >= raw.length * 0.5;
  const hasOwnDistance = raw.length > 1 && raw.every((p) => p.dist != null);
  // Without the watch's own distance, only points with a position can be measured.
  if (!hasOwnDistance) raw = located;
  if (raw.length < 2) {
    throw new RaceFileError("That file has no route in it. Please add a GPX or TCX of your race.");
  }

  const timed = raw.filter((p) => p.ms != null);
  const hasTime = timed.length >= raw.length * 0.9 && timed.length >= 2;
  if (hasTime) raw = timed;

  const startMs = raw[0]?.ms ?? null;
  const startDist = raw[0]?.dist ?? 0;
  const points: TrackPoint[] = [];
  let d = 0;
  let prev: Raw | undefined;
  for (const p of raw) {
    if (hasOwnDistance) {
      d = Math.max(d, (p.dist ?? 0) - startDist);
    } else if (prev && prev.lat != null && prev.lon != null && p.lat != null && p.lon != null) {
      d += haversine(prev.lat, prev.lon, p.lat, p.lon);
    }
    points.push({
      lat: p.lat,
      lon: p.lon,
      d,
      t: hasTime && p.ms != null && startMs != null ? (p.ms - startMs) / 1000 : null,
    });
    prev = p;
  }

  const lastPoint = points[points.length - 1];
  const distance = lastPoint?.d ?? 0;
  if (distance < 100) {
    throw new RaceFileError("That file is too short to make splits from.");
  }

  let date: string | null = null;
  if (hasTime && startMs != null) {
    // File times are in UTC; the longitude gives a good-enough local day.
    const lon = located[0]?.lon ?? 0;
    const local = new Date(startMs + Math.round(lon / 15) * 3600_000);
    date = local.toISOString().slice(0, 10);
  }

  return {
    points,
    hasTime,
    hasRoute,
    distance,
    seconds: hasTime ? (lastPoint?.t ?? null) : null,
    date,
  };
}

export type RoutePoint = { x: number; y: number; d: number };

/** Flattens the course for drawing: x to the east, y to the south, d in scaled metres. */
export function projectRoute(track: Track, scale: number, maxPoints = 1500): RoutePoint[] | null {
  if (!track.hasRoute) return null;
  const pts = track.points.filter((p) => p.lat != null && p.lon != null);
  if (pts.length < 2) return null;
  const meanLat = pts.reduce((s, p) => s + (p.lat ?? 0), 0) / pts.length;
  const k = Math.cos((meanLat * Math.PI) / 180);
  const stride = Math.max(1, Math.ceil(pts.length / maxPoints));
  const out: RoutePoint[] = [];
  pts.forEach((p, i) => {
    if (i % stride === 0 || i === pts.length - 1) {
      out.push({ x: (p.lon ?? 0) * k, y: -(p.lat ?? 0), d: p.d * scale });
    }
  });
  return out;
}
