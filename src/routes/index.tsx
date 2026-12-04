import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Download, ImagePlus, Minus, Plus, Share2, Upload, X, ZoomIn } from "lucide-react";

import { loadPosterFonts, PosterCanvas } from "@/components/PosterCanvas";
import { exampleTrack } from "@/lib/example-race";
import {
  drawPoster,
  FORMATS,
  LAYOUTS,
  PALETTES,
  type PhotoStrength,
  type PosterLayout,
  type PosterModel,
  type Skyline,
} from "@/lib/poster";
import { parseRaceFile, projectRoute, RaceFileError, type Track } from "@/lib/race-file";
import {
  computeSplits,
  evenSamples,
  fastestIndex,
  formatClock,
  marathonScale,
  MOMENT_MAX_LENGTH,
  notesForSplits,
  parseClock,
  UNIT_METERS,
  type Moment,
  type Sample,
  type Unit,
} from "@/lib/splits";
import { loadSkyline, SKYLINE_CITIES, skylineCityFor } from "@/lib/skylines";
import { cn } from "@/lib/utils";

const TITLE = "Design Your Marathon Splits Poster";
const DESCRIPTION =
  "Add your race file and get every mile or kilometre of your marathon, with your route, as a high-res poster image to download or share.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const RACES = [
  "Amsterdam Marathon", "Athens Authentic Marathon", "Barcelona Marathon", "Berlin Marathon",
  "Boston Marathon", "Cape Town Marathon", "Chicago Marathon", "Cologne Marathon",
  "Copenhagen Marathon", "Dublin Marathon", "Frankfurt Marathon", "Hamburg Marathon",
  "Lisbon Marathon", "London Marathon", "Los Angeles Marathon", "Madrid Marathon",
  "Manchester Marathon", "Munich Marathon", "New York City Marathon", "Paris Marathon",
  "Prague Marathon", "Rome Marathon", "Rotterdam Marathon", "Seville Marathon",
  "Stockholm Marathon", "Sydney Marathon", "Tokyo Marathon", "Valencia Marathon",
  "Vienna Marathon", "Zurich Marathon",
];

const MONTHS = [
  "January", "February", "March", "April", "May", "June", "July", "August", "September",
  "October", "November", "December",
];

function formatDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const month = MONTHS[(m ?? 1) - 1];
  if (!y || !month || !d) return "";
  return `${month} ${d}, ${y}`;
}

function headlineFrom(race: string): string {
  const short = race.replace(/\bmarathon\b/gi, "").replace(/\s+/g, " ").trim();
  return short || race.trim();
}

function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "race"
  );
}

const MOMENT_IDEAS = ["Water break", "Hit the wall", "Saw my family", "Kissed my husband", "Second wind"];
const MAX_MOMENTS = 8;
const ZOOMS = [1, 1.5, 2, 3, 4];
/** How far the poster zooms in when a moment asks to be shown. */
const MOMENT_ZOOM = 3;

type Tab = "race" | "design" | "moments";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border py-6 first:border-t-0 first:pt-0">
      <h2 className="mb-4 font-mono text-xs font-medium uppercase tracking-[0.14em] text-brand">{title}</h2>
      {children}
    </section>
  );
}

function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-muted-foreground">
      {children}
    </label>
  );
}

const inputClass =
  "h-11 w-full rounded-md border border-border bg-card px-3 text-base text-foreground placeholder:text-muted-foreground/55 focus:border-brand focus:outline-hidden";

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-full bg-secondary p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
            o.value === value
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between gap-4 py-2.5 text-left text-base"
    >
      <span>{label}</span>
      <span
        aria-hidden
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors",
          on ? "bg-brand" : "bg-accent",
        )}
      >
        <span
          className={cn(
            "absolute top-1 size-4 rounded-full transition-all",
            on ? "left-6 bg-brand-foreground" : "left-1 bg-muted-foreground",
          )}
        />
      </span>
    </button>
  );
}

/** Small diagram of how a layout divides the poster between route and splits. */
function LayoutIcon({ id }: { id: PosterLayout }) {
  const line = (x: number, y: number, w: number) => (
    <rect key={`${x}-${y}`} x={x} y={y} width={w} height="1.6" rx="0.8" fill="currentColor" />
  );
  const route = (d: string, w: number) => (
    <path d={d} fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  );
  return (
    <svg viewBox="0 0 36 48" className="h-16 w-12" aria-hidden>
      <rect x="0.75" y="0.75" width="34.5" height="46.5" rx="2.5" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
      <rect x="5" y="5" width="18" height="4" fill="currentColor" />
      {id === "splits" && (
        <>
          {route("M22 17 l3 -3 l3 2 l3 -2", 1.4)}
          {[21, 25, 29, 33, 37, 41].map((y, i) => line(5, y, [22, 16, 25, 19, 13, 21][i] ?? 16))}
        </>
      )}
      {id === "balanced" && (
        <>
          {route("M8 24 l5 -8 l6 5 l5 -6 l5 4", 1.7)}
          {[30, 34, 38, 42].map((y, i) => line(5, y, [22, 16, 25, 19][i] ?? 16))}
        </>
      )}
      {id === "backdrop" && (
        <>
          <g opacity="0.45">{route("M6 38 l6 -20 l7 11 l6 -15 l5 10", 2.4)}</g>
          {[17, 21, 25, 29, 33, 37, 41].map((y, i) => line(5, y, [22, 16, 25, 19, 13, 21, 17][i] ?? 16))}
        </>
      )}
      {id === "route" && (
        <>
          {route("M7 30 l5 -13 l7 8 l6 -11 l5 7", 2)}
          {[37, 41].flatMap((y, i) => [line(5, y, i ? 8 : 11), line(20, y, i ? 11 : 7)])}
        </>
      )}
    </svg>
  );
}

function Index() {
  const example = useMemo(() => exampleTrack(), []);
  const fileInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLElement>(null);
  const focusKey = useRef(0);
  const nextMomentId = useRef(1);

  const [tab, setTab] = useState<Tab>("race");
  const [track, setTrack] = useState<Track | null>(null);
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");
  const [dragging, setDragging] = useState(false);

  const [race, setRace] = useState("");
  const [headline, setHeadline] = useState("");
  const [headlineEdited, setHeadlineEdited] = useState(false);
  const [day, setDay] = useState("");
  const [name, setName] = useState("");
  const [bib, setBib] = useState("");
  const [finish, setFinish] = useState("");

  const [unit, setUnit] = useState<Unit>("mi");
  const [paletteId, setPaletteId] = useState("blue-night");
  const [formatId, setFormatId] = useState("poster");
  const [layout, setLayout] = useState<PosterLayout>("splits");
  const [showRoute, setShowRoute] = useState(true);
  const [distress, setDistress] = useState(true);
  const [showTimes, setShowTimes] = useState(true);
  const [showFastest, setShowFastest] = useState(true);
  const [moments, setMoments] = useState<Moment[]>([]);
  const [transparent, setTransparent] = useState(false);
  const [photo, setPhoto] = useState<{ image: ImageBitmap; name: string } | null>(null);
  const [photoStrength, setPhotoStrength] = useState<PhotoStrength>("balanced");
  const [photoError, setPhotoError] = useState("");
  const [skylineOn, setSkylineOn] = useState(false);
  const [skylineChoice, setSkylineChoice] = useState("");
  const [skyline, setSkyline] = useState<{ id: string; data: Skyline } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [focus, setFocus] = useState<{ split: number; key: number } | null>(null);

  const [busy, setBusy] = useState<"" | "download" | "share">("");
  const [notice, setNotice] = useState("");

  const palette = PALETTES.find((p) => p.id === paletteId) ?? PALETTES[0]!;
  const format = FORMATS.find((f) => f.id === formatId) ?? FORMATS[0]!;
  const finishSeconds = parseClock(finish);
  const finishInvalid = finish.trim() !== "" && finishSeconds == null;
  const needsFinish = !!track && !track.hasTime;
  // The city follows the race name until the visitor picks one themselves.
  const skylineCity = skylineChoice || skylineCityFor(race) || "";
  const wantedSkyline = skylineOn ? skylineCity : "";

  useEffect(() => {
    if (!wantedSkyline) return;
    let live = true;
    void loadSkyline(wantedSkyline).then((data) => {
      if (live && data) setSkyline({ id: wantedSkyline, data });
    });
    return () => {
      live = false;
    };
  }, [wantedSkyline]);

  const model = useMemo<PosterModel>(() => {
    const source = track ?? example;
    const scale = marathonScale(source.distance);
    const distance = source.distance * scale;
    let samples: Sample[] = [];
    if (source.hasTime) {
      samples = source.points.flatMap((p) => (p.t == null ? [] : [{ d: p.d * scale, t: p.t }]));
    } else if (finishSeconds) {
      samples = evenSamples(distance, finishSeconds);
    }
    const splits = computeSplits(samples, unit);
    const fastest = fastestIndex(splits);
    const step = UNIT_METERS[unit];
    const seconds = finishSeconds ?? source.seconds;
    const units = distance / step;
    const unitName = unit === "mi" ? "MI" : "KM";
    const raceText = race.trim() || (track ? "" : "Your Marathon");
    const dayText = day ? formatDay(day) : track ? "" : "Race Day";

    return {
      title: headline.trim() || "Your Race",
      name: name.trim() || "Your Name",
      bib: bib.trim().replace(/^#+\s*/, ""),
      time: seconds ? formatClock(seconds) : "–:––:––",
      footer: [raceText, dayText].filter(Boolean).join(" · "),
      footerSub: seconds ? `Avg pace ${formatClock(seconds / units)}/${unitName}` : "",
      distance: `${units.toFixed(1)} ${unitName}`,
      splits,
      fastest,
      splitLabels: splits.map((s) => formatClock(s.partial ? s.seconds : s.pace)),
      notes: notesForSplits(moments, unit, splits.length),
      layout,
      safe: format.safe,
      transparent,
      photo: photo
        ? { image: photo.image, width: photo.image.width, height: photo.image.height, strength: photoStrength }
        : null,
      skyline: wantedSkyline && skyline?.id === wantedSkyline ? skyline.data : null,
      showTimes,
      showFastest,
      distress,
      route: showRoute ? projectRoute(source, scale) : null,
      palette,
    };
  }, [track, example, unit, finishSeconds, race, day, headline, name, bib, moments, layout, format, transparent, photo, photoStrength, wantedSkyline, skyline, showTimes, showFastest, distress, showRoute, palette]);

  async function addFile(file: File | undefined) {
    if (!file) return;
    setFileError("");
    setNotice("");
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".fit") || lower.endsWith(".zip")) {
      setFileError("FIT files aren't supported here yet. Please export your race as GPX or TCX.");
      return;
    }
    try {
      const parsed = parseRaceFile(await file.text(), file.name);
      setTrack(parsed);
      setFileName(file.name);
      if (parsed.date && !day) setDay(parsed.date);
    } catch (e) {
      setFileError(
        e instanceof RaceFileError ? e.message : "We couldn't read that file. Please add a GPX or TCX file.",
      );
    }
  }

  async function addPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoError("");
    try {
      // Read in the browser only, like the race file; the photo is never uploaded.
      const image = await createImageBitmap(file);
      setPhoto((old) => {
        old?.image.close();
        return { image, name: file.name };
      });
    } catch {
      setPhotoError("We couldn't open that picture. Please try a JPG or PNG photo.");
    }
  }

  function removePhoto() {
    setPhoto((old) => {
      old?.image.close();
      return null;
    });
  }

  async function renderPng(): Promise<File> {
    await loadPosterFonts();
    const canvas = document.createElement("canvas");
    drawPoster(canvas, format.width, format.height, model);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("The image could not be made");
    return new File([blob], `${slug(model.title)}-splits-${format.id}.png`, { type: "image/png" });
  }

  function save(file: File) {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function onDownload() {
    setBusy("download");
    setNotice("");
    try {
      save(await renderPng());
      setNotice("Your poster was downloaded.");
    } catch {
      setNotice("Something went wrong making the image. Please try again.");
    } finally {
      setBusy("");
    }
  }

  async function onShare() {
    setBusy("share");
    setNotice("");
    try {
      const file = await renderPng();
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `${model.title} · ${model.time}` });
      } else {
        save(file);
        setNotice("Sharing isn't available in this browser, so the image was downloaded instead.");
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        setNotice("Something went wrong sharing the image. Please try the download instead.");
      }
    } finally {
      setBusy("");
    }
  }

  const unitWord = unit === "mi" ? "Mile" : "Kilometer";
  const shown = moments.filter((m) => m.unit === unit);
  const otherUnitCount = moments.length - shown.length;

  function showSplit(split: number, zoomIn: boolean) {
    if (!zoomIn && zoom <= 1) return;
    if (zoomIn) {
      setZoom((z) => Math.max(z, MOMENT_ZOOM));
      stage.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    setFocus({ split, key: ++focusKey.current });
  }

  function addMoment(text = "") {
    if (shown.length >= MAX_MOMENTS || model.splits.length === 0) return;
    const taken = new Set(shown.map((m) => m.split));
    const middle = Math.floor(model.splits.length / 2);
    let split = middle;
    for (let k = 0; k < model.splits.length; k++) {
      const candidate = (middle + k) % model.splits.length;
      if (!taken.has(candidate)) {
        split = candidate;
        break;
      }
    }
    setMoments((list) => [...list, { id: nextMomentId.current++, unit, split, text }]);
    showSplit(split, false);
  }

  function changeMoment(id: number, patch: Partial<Pick<Moment, "split" | "text">>) {
    setMoments((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    if (patch.split != null) showSplit(patch.split, false);
  }

  const zoomIndex = ZOOMS.indexOf(zoom);
  function stepZoom(by: number) {
    const next = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (zoomIndex < 0 ? 0 : zoomIndex) + by))];
    if (next) setZoom(next);
  }

  const ready = !!track && model.splits.length > 0;
  const caption = track
    ? `${model.name} · ${model.title} · ${model.time}`
    : "An example until you add your race file.";
  const status =
    notice ||
    (ready
      ? "Your poster is ready."
      : needsFinish
        ? "Add your finish time and it's ready to download."
        : "Add your race file and it's ready to download.");
  const tabs: { id: Tab; label: string }[] = [
    { id: "race", label: "Race" },
    { id: "design", label: "Design" },
    { id: "moments", label: shown.length > 0 ? `Moments · ${shown.length}` : "Moments" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 grid h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-background px-4 lg:px-6">
        <p className="truncate font-display text-lg font-black uppercase tracking-tight">
          Splits<span className="text-brand">/</span>Poster
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!ready || busy !== ""}
            onClick={() => void onShare()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-input px-4 text-sm font-medium transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Share2 className="size-4" aria-hidden />
            <span className="sr-only sm:not-sr-only">{busy === "share" ? "Getting ready…" : "Share"}</span>
          </button>
          <button
            type="button"
            disabled={!ready || busy !== ""}
            onClick={() => void onDownload()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="size-4" aria-hidden />
            {busy === "download" ? "Making…" : "Download"}
            <span className="hidden sm:inline">PNG</span>
          </button>
        </div>
      </header>

      <main className="lg:grid lg:grid-cols-[27rem_minmax(0,1fr)]">
        <section
          ref={stage}
          aria-label="Poster preview"
          className="scroll-mt-14 flex flex-col items-center justify-center gap-4 bg-stage px-4 py-6 transition-colors lg:sticky lg:top-14 lg:order-2 lg:h-[calc(100vh-3.5rem)] lg:px-10"
          style={{
            backgroundImage: `radial-gradient(ellipse at 50% 40%, color-mix(in oklab, ${palette.bg} 26%, transparent), transparent 70%)`,
          }}
        >
          <PosterCanvas
            model={model}
            ratio={format.height / format.width}
            label={track ? `Your poster: ${caption}` : "An example splits poster"}
            className="max-h-[68vh] lg:max-h-[calc(100vh-14rem)]"
            zoom={zoom}
            focus={focus}
          />
          <div className="flex flex-col items-center gap-2">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Choice
                label="Shape"
                value={format.id}
                onChange={setFormatId}
                options={FORMATS.map((f) => ({ value: f.id, label: f.label }))}
              />
              <div role="group" aria-label="Zoom" className="inline-flex items-center rounded-full bg-secondary p-1">
                <button
                  type="button"
                  aria-label="Zoom out"
                  disabled={zoom <= 1}
                  onClick={() => stepZoom(-1)}
                  className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
                >
                  <Minus className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Show the whole poster"
                  onClick={() => setZoom(1)}
                  className="min-w-12 rounded-full px-1 font-mono text-xs text-foreground"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  disabled={zoom >= (ZOOMS[ZOOMS.length - 1] ?? 4)}
                  onClick={() => stepZoom(1)}
                  className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
                >
                  <Plus className="size-4" aria-hidden />
                </button>
              </div>
            </div>
            <p className="text-center font-mono text-xs text-muted-foreground">
              PNG · {format.width} × {format.height} px
              {transparent ? " · no background" : ""}
              {zoom > 1 ? " · drag the poster to move around" : ""}
              {format.safe ? " · top and bottom kept clear for Instagram's buttons" : ""}
            </p>
            <p role="status" className="text-center text-sm text-foreground/85">
              {status}
            </p>
          </div>
        </section>

        <section className="border-border lg:order-1 lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto lg:border-r">
          <div className="px-5 pb-5 pt-7 lg:px-7">
            <h1 className="font-display text-3xl font-black uppercase leading-[0.95] tracking-tight">
              {TITLE}
            </h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Your race file becomes a poster of every mile or kilometer and the route you ran. Free to
              download and share.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Poster settings"
            className="sticky top-14 z-10 grid grid-cols-3 border-y border-border bg-background lg:top-0"
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className={cn(
                  "border-b-2 px-2 py-3 font-mono text-xs font-medium uppercase tracking-[0.12em] transition-colors",
                  tab === t.id
                    ? "border-brand text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
            className="px-5 pb-16 pt-6 lg:px-7"
          >
            {tab === "race" && (
              <>
                <Group title="Race file">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      void addFile(e.dataTransfer.files[0]);
                    }}
                    className={cn(
                      "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-lg border border-dashed border-input bg-card p-4 transition-colors",
                      dragging && "border-brand bg-secondary",
                    )}
                  >
                    <span className="flex size-11 items-center justify-center rounded-full bg-brand text-brand-foreground">
                      <Upload className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-base font-medium">
                        {fileName ? fileName : "Drop your race file here"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        GPX or TCX · or{" "}
                        <button
                          type="button"
                          onClick={() => fileInput.current?.click()}
                          className="font-medium text-foreground underline underline-offset-2"
                        >
                          {fileName ? "choose another file" : "choose the file"}
                        </button>
                      </p>
                    </div>
                    <input
                      ref={fileInput}
                      type="file"
                      accept=".gpx,.tcx,application/gpx+xml,application/xml,text/xml"
                      aria-label="Race file"
                      className="sr-only"
                      onChange={(e) => {
                        void addFile(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </div>
                  {fileError && (
                    <p role="alert" className="mt-3 text-sm font-medium text-destructive">
                      {fileError}
                    </p>
                  )}
                  {track && !track.hasRoute && (
                    <p className="mt-3 text-sm text-muted-foreground">
                      This file has no GPS in it, so the poster shows your splits without the route.
                    </p>
                  )}
                  {needsFinish && (
                    <p className="mt-3 text-sm text-muted-foreground">
                      This file has the route but no timing. Add your finish time below and the splits are
                      spread evenly.
                    </p>
                  )}
                  <details className="mt-4 text-sm">
                    <summary className="cursor-pointer font-medium underline underline-offset-2">
                      Where do I find it?
                    </summary>
                    <dl className="mt-3 space-y-2 text-muted-foreground">
                      {[
                        ["Garmin Connect", "On connect.garmin.com, open the activity, then the gear menu → Export to GPX."],
                        ["COROS", "In the app, open the activity, then ⋯ → Export Data → GPX."],
                        ["Strava", "On strava.com (the app can't do it), open your race, then ⋯ → Export GPX."],
                        ["Polar Flow", "Open the session, then ⋯ → Export session → GPX or TCX."],
                        ["Apple Watch", "Apple's apps don't export one. If your runs go to Strava, export it from there."],
                      ].map(([k, v]) => (
                        <div key={k}>
                          <dt className="inline font-medium text-foreground">{k} </dt>
                          <dd className="inline">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                  <p className="mt-4 text-xs text-muted-foreground">
                    Your file stays on your device. It is read in your browser and never uploaded.
                  </p>
                </Group>

                <Group title="The race">
                  <div className="space-y-4">
                    <div>
                      <FieldLabel htmlFor="race">Race</FieldLabel>
                      <input
                        id="race"
                        list="races"
                        value={race}
                        placeholder="Berlin Marathon"
                        onChange={(e) => {
                          setRace(e.target.value);
                          if (!headlineEdited) setHeadline(headlineFrom(e.target.value));
                        }}
                        className={inputClass}
                      />
                      <datalist id="races">
                        {RACES.map((r) => (
                          <option key={r} value={r} />
                        ))}
                      </datalist>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <FieldLabel htmlFor="headline">Headline on the poster</FieldLabel>
                        <input
                          id="headline"
                          value={headline}
                          placeholder="Berlin"
                          maxLength={28}
                          onChange={(e) => {
                            setHeadline(e.target.value);
                            setHeadlineEdited(e.target.value.trim() !== "");
                          }}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor="day">Race day</FieldLabel>
                        <input
                          id="day"
                          type="date"
                          value={day}
                          onChange={(e) => setDay(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>
                </Group>

                <Group title="The runner">
                  <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8.5rem]">
                    <div>
                      <FieldLabel htmlFor="name">Name on the poster</FieldLabel>
                      <input
                        id="name"
                        value={name}
                        maxLength={40}
                        autoComplete="name"
                        onChange={(e) => setName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="bib">Bib number (optional)</FieldLabel>
                      <input
                        id="bib"
                        value={bib}
                        maxLength={8}
                        placeholder="4127"
                        autoComplete="off"
                        onChange={(e) => setBib(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="mt-4 max-w-56">
                    <FieldLabel htmlFor="finish">
                      {needsFinish ? "Finish time" : "Chip time (optional)"}
                    </FieldLabel>
                    <input
                      id="finish"
                      value={finish}
                      inputMode="numeric"
                      placeholder="3:28:14"
                      aria-invalid={finishInvalid}
                      onChange={(e) => setFinish(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {needsFinish
                      ? "Your file has no timing, so we need your finish time."
                      : "We take your time from your file. Your chip time can go over it."}
                  </p>
                  {finishInvalid && (
                    <p className="mt-2 text-sm font-medium text-destructive">
                      Write it as hours:minutes:seconds, like 3:28:14.
                    </p>
                  )}
                </Group>
              </>
            )}

            {tab === "design" && (
              <>
                <Group title="Layout">
                  <div role="group" aria-label="Layout" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {LAYOUTS.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        aria-pressed={layout === l.id}
                        title={l.hint}
                        onClick={() => setLayout(l.id)}
                        className={cn(
                          "flex flex-col items-center gap-2 rounded-lg border px-1 py-3 text-xs font-medium transition-colors",
                          layout === l.id
                            ? "border-brand bg-card text-foreground"
                            : "border-border text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <LayoutIcon id={l.id} />
                        {l.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {LAYOUTS.find((l) => l.id === layout)?.hint}.
                    {!model.route && " Layouts need the route, which is off or missing from your file."}
                  </p>
                </Group>

                <Group title="Distance">
                  <Choice
                    label="Distance unit"
                    value={unit}
                    onChange={setUnit}
                    options={[
                      { value: "mi", label: "Miles" },
                      { value: "km", label: "Kilometers" },
                    ]}
                  />
                </Group>

                <Group title={`Color · ${palette.name}`}>
                  <div className="flex flex-wrap gap-2.5">
                    {PALETTES.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        aria-label={p.name}
                        aria-pressed={p.id === paletteId}
                        title={p.name}
                        onClick={() => setPaletteId(p.id)}
                        className={cn(
                          "size-10 rounded-md border border-border ring-offset-2 ring-offset-background transition-shadow",
                          p.id === paletteId && "ring-2 ring-brand",
                        )}
                        style={{
                          background: `linear-gradient(135deg, ${p.bg} 0 62%, ${p.ink} 62% 82%, ${p.accent} 82%)`,
                        }}
                      />
                    ))}
                  </div>
                </Group>

                <Group title="Details">
                  <div className="divide-y divide-border">
                    <Toggle label="Route" on={showRoute} onChange={setShowRoute} />
                    <Toggle label="Worn print texture" on={distress} onChange={setDistress} />
                    <Toggle label="Split times" on={showTimes} onChange={setShowTimes} />
                    <Toggle
                      label={unit === "mi" ? "Highlight fastest mile" : "Highlight fastest kilometer"}
                      on={showFastest}
                      onChange={setShowFastest}
                    />
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    This changes only the split bar. The route always stays one color.
                  </p>
                </Group>

                <Group title="Your photo">
                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                    <button
                      type="button"
                      onClick={() => photoInput.current?.click()}
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-input px-4 text-sm font-medium transition-colors hover:bg-secondary"
                    >
                      <ImagePlus className="size-4" aria-hidden />
                      {photo ? "Change photo" : "Add a photo"}
                    </button>
                    <p className="min-w-0 truncate text-sm text-muted-foreground">{photo?.name ?? ""}</p>
                    {photo && (
                      <button
                        type="button"
                        aria-label="Remove the photo"
                        onClick={removePhoto}
                        className="flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                      >
                        <X className="size-4" aria-hidden />
                      </button>
                    )}
                    <input
                      ref={photoInput}
                      type="file"
                      accept="image/*"
                      aria-label="Photo from the event"
                      className="sr-only"
                      onChange={(e) => {
                        void addPhoto(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </div>
                  {photoError && (
                    <p role="alert" className="mt-3 text-sm font-medium text-destructive">
                      {photoError}
                    </p>
                  )}
                  {photo && (
                    <div className="mt-4">
                      <FieldLabel>How much the photo shows</FieldLabel>
                      <Choice
                        label="How much the photo shows"
                        value={photoStrength}
                        onChange={setPhotoStrength}
                        options={[
                          { value: "subtle", label: "Subtle" },
                          { value: "balanced", label: "Balanced" },
                          { value: "strong", label: "Strong" },
                        ]}
                      />
                    </div>
                  )}
                  <p className="mt-3 text-sm text-muted-foreground">
                    {photo && transparent
                      ? "The photo is hidden while the transparent background is on."
                      : "A picture from race day fills the poster behind your splits, tinted in the poster color. It stays on your device and is never uploaded."}
                  </p>
                </Group>

                <Group title="Background">
                  <Toggle label="Transparent background" on={transparent} onChange={setTransparent} />
                  <p className="text-sm text-muted-foreground">
                    {transparent
                      ? "The PNG has no background color, only the print, so you can lay it over a photo. The grey squares are not part of the image."
                      : "Turn on to get the print without the background color, ready to lay over a photo."}
                  </p>
                </Group>

                <Group title="City skyline">
                  <Toggle label="Skyline along the bottom" on={skylineOn} onChange={setSkylineOn} />
                  {skylineOn && (
                    <div className="mt-2">
                      <FieldLabel htmlFor="skyline-city">City</FieldLabel>
                      <select
                        id="skyline-city"
                        value={skylineCity}
                        onChange={(e) => setSkylineChoice(e.target.value)}
                        className={cn(inputClass, "px-2")}
                      >
                        {!skylineCity && <option value="">Choose a city</option>}
                        {SKYLINE_CITIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {skylineCity
                          ? "The skyline runs across the whole width at the bottom edge."
                          : "We couldn't tell the city from your race name. Pick the one you ran in."}
                      </p>
                    </div>
                  )}
                </Group>
              </>
            )}

            {tab === "moments" && (
              <Group title="Moments on your splits">
                <p className="mb-4 text-sm text-muted-foreground">
                  Write a few words on the {unitWord.toLowerCase()}s where something happened. They are
                  printed on that {unitWord.toLowerCase()}'s bar. Tap the magnifier beside a moment to zoom in
                  on it.
                </p>

                {shown.length > 0 && (
                  <ul className="mb-4 space-y-2">
                    {shown.map((m) => (
                      <li key={m.id} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto_auto] items-center gap-1.5">
                        <select
                          aria-label={unitWord}
                          value={m.split}
                          onChange={(e) => changeMoment(m.id, { split: Number(e.target.value) })}
                          className={cn(inputClass, "px-2")}
                        >
                          {model.splits.map((s, i) => (
                            <option key={s.label} value={i}>
                              {unit === "mi" ? "Mile" : "Km"} {s.label}
                            </option>
                          ))}
                        </select>
                        <input
                          aria-label={`What happened at ${unitWord.toLowerCase()} ${model.splits[m.split]?.label ?? ""}`}
                          value={m.text}
                          maxLength={MOMENT_MAX_LENGTH}
                          placeholder="What happened?"
                          onChange={(e) => changeMoment(m.id, { text: e.target.value })}
                          className={inputClass}
                        />
                        <button
                          type="button"
                          aria-label={`Show ${unitWord.toLowerCase()} ${model.splits[m.split]?.label ?? ""} on the poster`}
                          title="Show on the poster"
                          onClick={() => showSplit(m.split, true)}
                          className="flex size-10 items-center justify-center rounded-md text-brand transition-colors hover:bg-secondary"
                        >
                          <ZoomIn className="size-4" aria-hidden />
                        </button>
                        <button
                          type="button"
                          aria-label="Remove this moment"
                          onClick={() => setMoments((list) => list.filter((x) => x.id !== m.id))}
                          className="flex size-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                        >
                          <X className="size-4" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {shown.length < MAX_MOMENTS ? (
                  <>
                    <button
                      type="button"
                      onClick={() => addMoment()}
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-input px-4 text-sm font-medium transition-colors hover:bg-secondary"
                    >
                      <Plus className="size-4" aria-hidden />
                      Add a moment
                    </button>
                    <p className="mb-2 mt-6 text-sm text-muted-foreground">Or start from one of these:</p>
                    <div className="flex flex-wrap gap-2">
                      {MOMENT_IDEAS.map((idea) => (
                        <button
                          key={idea}
                          type="button"
                          onClick={() => addMoment(idea)}
                          className="rounded-full bg-secondary px-3 py-1.5 text-sm text-foreground/90 transition-colors hover:bg-accent"
                        >
                          {idea}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    That's {MAX_MOMENTS} moments, the most that fit. Remove one to add another.
                  </p>
                )}

                <p className="mt-6 text-xs text-muted-foreground">
                  Up to {MOMENT_MAX_LENGTH} letters each. A long note on a short bar is printed beside it.
                  {otherUnitCount > 0 &&
                    ` Your ${otherUnitCount} ${unit === "mi" ? "kilometer" : "mile"} moment${otherUnitCount === 1 ? " is" : "s are"} kept and come back when you switch.`}
                </p>
              </Group>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
