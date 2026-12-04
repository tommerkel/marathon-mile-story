import { afterEach, describe, expect, it, vi } from "vitest";

import { drawPoster, PALETTES, type PosterModel } from "@/lib/poster";

type DrawCall = { method: string; text?: string; fillStyle?: string; strokeStyle?: string };
type RecordingContext = CanvasRenderingContext2D & { calls: DrawCall[] };

function recordingContext(): RecordingContext {
  const calls: DrawCall[] = [];
  let fillStyle = "#000000";
  let strokeStyle = "#000000";
  const context = {
    calls,
    fillText(text: string) {
      calls.push({ method: "fillText", text, fillStyle });
    },
    measureText(text: string) {
      return { width: text.length * 20 } as TextMetrics;
    },
    stroke() {
      calls.push({ method: "stroke", strokeStyle });
    },
    fill() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    rect() {},
    clip() {},
    arc() {},
    moveTo() {},
    lineTo() {},
    save() {},
    restore() {},
    drawImage() {},
  };

  return new Proxy(context, {
    get(target, property: string) {
      if (property === "fillStyle") return fillStyle;
      if (property === "strokeStyle") return strokeStyle;
      return target[property as keyof typeof target];
    },
    set(target, property: string, value: unknown) {
      if (property === "fillStyle") fillStyle = String(value);
      else if (property === "strokeStyle") strokeStyle = String(value);
      else Object.assign(target, { [property]: value });
      return true;
    },
  }) as unknown as RecordingContext;
}

function render(model: PosterModel): RecordingContext[] {
  const contexts: RecordingContext[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => {
    const context = recordingContext();
    contexts.push(context);
    return context;
  });
  drawPoster(document.createElement("canvas"), 1000, 1400, model);
  return contexts;
}

function model(showFastest: boolean): PosterModel {
  return {
    title: "Test Race",
    name: "Test Runner",
    bib: "",
    time: "3:00:00",
    footer: "Test Race",
    footerSub: "Avg pace 6:52/MI",
    distance: "26.2 MI",
    splits: [
      { label: "1", seconds: 400, meters: 1609.344, pace: 400, partial: false },
      { label: "2", seconds: 420, meters: 1609.344, pace: 420, partial: false },
    ],
    fastest: 0,
    splitLabels: ["6:40", "7:00"],
    notes: ["", ""],
    layout: "balanced",
    safe: undefined,
    transparent: false,
    skyline: null,
    photo: null,
    showTimes: true,
    showFastest,
    distress: false,
    route: [
      { x: 0, y: 0, d: 0 },
      { x: 100, y: 100, d: 1000 },
    ],
    palette: PALETTES[0]!,
  };
}

afterEach(() => vi.restoreAllMocks());

describe("fastest split highlight", () => {
  it("never paints a fastest-split accent onto the route", () => {
    const contexts = render(model(true));
    const strokes = contexts[1]?.calls.filter((call) => call.method === "stroke") ?? [];

    expect(strokes.length).toBeGreaterThan(0);
    expect(strokes.every((call) => call.strokeStyle === PALETTES[0]!.ink)).toBe(true);
  });

  it("can turn the fastest split's accent on and off", () => {
    const palette = PALETTES[0]!;
    const labelColor = (highlight: boolean) => {
      const contexts = render(model(highlight));
      vi.restoreAllMocks();
      return contexts[1]?.calls.find((call) => call.method === "fillText" && call.text === "1")?.fillStyle;
    };

    expect(labelColor(true)).toBe(palette.accent);
    expect(labelColor(false)).toBe(palette.ink);
  });
});
