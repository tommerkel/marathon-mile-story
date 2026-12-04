import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Download, Share2, Upload } from "lucide-react";

import { loadPosterFonts, PosterCanvas } from "@/components/PosterCanvas";
import { exampleTrack } from "@/lib/example-race";
import { drawPoster, FORMATS, PALETTES, type PosterModel } from "@/lib/poster";
import { parseRaceFile, projectRoute, RaceFileError, type Track } from "@/lib/race-file";
import {
  computeSplits,
  evenSamples,
  fastestIndex,
  formatClock,
  marathonScale,
  parseClock,
  UNIT_METERS,
  type Sample,
  type Unit,
} from "@/lib/splits";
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

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border py-8">
      <h2 className="mb-5 flex items-baseline gap-3 text-2xl font-medium tracking-tight">
        <span className="text-sm font-semibold text-brand">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1 block text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground"
    >
      {children}
    </label>
  );
}

const inputClass =
  "w-full border-0 border-b border-input bg-transparent px-0 py-2 text-lg text-foreground placeholder:text-muted-foreground/60 focus:border-foreground focus:outline-hidden";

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
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-md bg-secondary p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-sm px-3.5 py-1.5 text-sm font-medium transition-colors",
            o.value === value
              ? "bg-primary text-primary-foreground"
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
      className="flex w-full items-center justify-between border-b border-border py-3 text-left text-base"
    >
      <span>{label}</span>
      <span className={cn("text-sm font-medium", on ? "text-foreground" : "text-muted-foreground")}>
        {on ? "On" : "Off"}
      </span>
    </button>
  );
}

function Index() {
  const example = useMemo(() => exampleTrack(), []);
  const fileInput = useRef<HTMLInputElement>(null);

  const [track, setTrack] = useState<Track | null>(null);
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");
  const [dragging, setDragging] = useState(false);

  const [race, setRace] = useState("");
  const [headline, setHeadline] = useState("");
  const [headlineEdited, setHeadlineEdited] = useState(false);
  const [day, setDay] = useState("");
  const [name, setName] = useState("");
  const [finish, setFinish] = useState("");

  const [unit, setUnit] = useState<Unit>("mi");
  const [paletteId, setPaletteId] = useState("blue-night");
  const [formatId, setFormatId] = useState("poster");
  const [showRoute, setShowRoute] = useState(true);
  const [distress, setDistress] = useState(true);
  const [showTimes, setShowTimes] = useState(true);
  const [showFastest, setShowFastest] = useState(true);

  const [busy, setBusy] = useState<"" | "download" | "share">("");
  const [notice, setNotice] = useState("");

  const palette = PALETTES.find((p) => p.id === paletteId) ?? PALETTES[0]!;
  const format = FORMATS.find((f) => f.id === formatId) ?? FORMATS[0]!;
  const finishSeconds = parseClock(finish);
  const finishInvalid = finish.trim() !== "" && finishSeconds == null;
  const needsFinish = !!track && !track.hasTime;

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
      title: headline.trim() || (track ? "Your Race" : "Your Race"),
      name: name.trim() || "Your Name",
      time: seconds ? formatClock(seconds) : "–:––:––",
      footer: [raceText, dayText].filter(Boolean).join(" · "),
      footerSub: seconds ? `Avg pace ${formatClock(seconds / units)}/${unitName}` : "",
      distance: `${units.toFixed(1)} ${unitName}`,
      splits,
      fastest,
      splitLabels: splits.map((s) => formatClock(s.partial ? s.seconds : s.pace)),
      showTimes,
      showFastest,
      distress,
      route: showRoute ? projectRoute(source, scale) : null,
      fastestRange: fastest >= 0 ? [fastest * step, (fastest + 1) * step] : null,
      palette,
    };
  }, [track, example, unit, finishSeconds, race, day, headline, name, showTimes, showFastest, distress, showRoute, palette]);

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

  const ready = !!track && model.splits.length > 0;
  const caption = track
    ? `${model.name} · ${model.title} · ${model.time}`
    : "An example until you add your race file, your name, your race and your race day.";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex h-16 items-center justify-center border-b border-border px-6">
        <p className="font-display text-2xl tracking-tight">Splits Poster</p>
      </header>

      <main className="lg:grid lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div
          className="flex flex-col items-center justify-center gap-4 px-5 py-6 transition-colors lg:sticky lg:top-0 lg:h-screen lg:px-10"
          style={{ backgroundColor: `color-mix(in oklab, ${palette.bg} 22%, var(--background))` }}
        >
          <PosterCanvas
            model={model}
            ratio={format.height / format.width}
            label={track ? `Your poster: ${caption}` : "An example splits poster"}
          />
          <p className="max-w-full text-center text-sm text-foreground/75">{caption}</p>
        </div>

        <div className="mx-auto w-full max-w-xl px-6 pb-16 pt-10 lg:border-l lg:border-border lg:px-12">
          <h1 className="font-display text-5xl leading-[1.02] tracking-tight">{TITLE}</h1>
          <p className="mb-8 mt-4 text-base text-muted-foreground">
            Every mile or kilometre of your marathon and the route you ran, from your race file, set in
            halftone on worn paper. Free to download and share.
          </p>

          <Step n={1} title="Your race file">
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
                "flex flex-col items-center border border-dashed border-input bg-card px-6 py-9 text-center transition-colors",
                dragging && "border-foreground bg-secondary",
              )}
            >
              <Upload className="mb-3 size-6 text-brand" aria-hidden />
              <p className="text-xl font-medium">
                {fileName ? fileName : "Drop your race file here"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                GPX or TCX · or{" "}
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="font-medium text-foreground underline underline-offset-2"
                >
                  {fileName ? "choose another file" : "choose the file"}
                </button>
              </p>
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
                This file has the route but no timing. Add your finish time in step 4 and the splits are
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
          </Step>

          <Step n={2} title="Your race">
            <div className="space-y-5">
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
              <div className="max-w-56">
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
          </Step>

          <Step n={3} title="Your name">
            <FieldLabel htmlFor="name">As it goes on the poster</FieldLabel>
            <input
              id="name"
              value={name}
              maxLength={40}
              autoComplete="name"
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </Step>

          <Step n={4} title="Your time">
            <p className="mb-4 text-sm text-muted-foreground">
              {needsFinish
                ? "Your file has no timing, so we need your finish time."
                : "We take your time from your file. Your chip time can go over it."}
            </p>
            <div className="max-w-56">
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
            {finishInvalid && (
              <p className="mt-2 text-sm font-medium text-destructive">
                Write it as hours:minutes:seconds, like 3:28:14.
              </p>
            )}
          </Step>

          <Step n={5} title="Your design">
            <div className="space-y-6">
              <div>
                <FieldLabel>Distance</FieldLabel>
                <Choice
                  label="Distance unit"
                  value={unit}
                  onChange={setUnit}
                  options={[
                    { value: "mi", label: "Miles" },
                    { value: "km", label: "Kilometers" },
                  ]}
                />
              </div>
              <div>
                <FieldLabel>Color · {palette.name}</FieldLabel>
                {(["dark", "light"] as const).map((tone) => (
                  <div key={tone} className="mt-2 flex items-center gap-3">
                    <span className="w-10 text-sm capitalize text-muted-foreground">{tone}</span>
                    <div className="flex flex-wrap gap-2">
                      {PALETTES.filter((p) => p.tone === tone).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          aria-label={p.name}
                          aria-pressed={p.id === paletteId}
                          title={p.name}
                          onClick={() => setPaletteId(p.id)}
                          className={cn(
                            "size-9 rounded-full border border-border ring-offset-2 ring-offset-background transition-shadow",
                            p.id === paletteId && "ring-2 ring-foreground",
                          )}
                          style={{
                            background: `linear-gradient(135deg, ${p.bg} 0 62%, ${p.ink} 62% 82%, ${p.accent} 82%)`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <Toggle label="Route" on={showRoute} onChange={setShowRoute} />
                <Toggle label="Distress" on={distress} onChange={setDistress} />
                <Toggle label="Split times" on={showTimes} onChange={setShowTimes} />
                <Toggle
                  label={unit === "mi" ? "Fastest mile" : "Fastest kilometer"}
                  on={showFastest}
                  onChange={setShowFastest}
                />
              </div>
            </div>
          </Step>

          <Step n={6} title="Download and share">
            <FieldLabel>Shape</FieldLabel>
            <Choice
              label="Shape"
              value={format.id}
              onChange={setFormatId}
              options={FORMATS.map((f) => ({ value: f.id, label: f.label }))}
            />
            <p className="mt-2 text-sm text-muted-foreground">
              PNG, {format.width} × {format.height} pixels.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={!ready || busy !== ""}
                onClick={() => void onDownload()}
                className="inline-flex h-13 items-center justify-center gap-2 rounded-md bg-primary px-5 text-base font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download className="size-4" aria-hidden />
                {busy === "download" ? "Making your PNG…" : "Download PNG"}
              </button>
              <button
                type="button"
                disabled={!ready || busy !== ""}
                onClick={() => void onShare()}
                className="inline-flex h-13 items-center justify-center gap-2 rounded-md border border-foreground px-5 text-base font-medium transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Share2 className="size-4" aria-hidden />
                {busy === "share" ? "Getting it ready…" : "Share"}
              </button>
            </div>
            <p role="status" className="mt-4 text-sm text-muted-foreground">
              {notice ||
                (ready
                  ? "Your poster is ready."
                  : needsFinish
                    ? "Add your finish time and it's ready to download."
                    : "Add your race file and it's ready to download.")}
            </p>
          </Step>
        </div>
      </main>
    </div>
  );
}
