import { describe, expect, it } from "vitest";
import {
  computeSplits,
  evenSamples,
  fastestIndex,
  formatClock,
  marathonScale,
  parseClock,
  type Sample,
} from "@/lib/splits";

describe("marathon splits", () => {
  it("gives 26 miles plus a 26.2 row in miles", () => {
    const splits = computeSplits(evenSamples(42195, 3 * 3600), "mi");
    expect(splits).toHaveLength(27);
    expect(splits[26]?.label).toBe("26.2");
    expect(splits[26]?.partial).toBe(true);
    expect(formatClock(splits[0]?.pace ?? 0)).toBe("6:52");
  });

  it("gives 42 kilometres plus a 42.2 row in kilometres", () => {
    const splits = computeSplits(evenSamples(42195, 3 * 3600), "km");
    expect(splits).toHaveLength(43);
    expect(splits[42]?.label).toBe("42.2");
    expect(formatClock(splits[0]?.pace ?? 0)).toBe("4:16");
    const total = splits.reduce((s, x) => s + x.seconds, 0);
    expect(total).toBeCloseTo(3 * 3600, 3);
  });

  it("scales a watch that measured long back to marathon distance", () => {
    const scale = marathonScale(42650);
    const samples = evenSamples(42650, 12000).map((s) => ({ d: s.d * scale, t: s.t }));
    const splits = computeSplits(samples, "km");
    expect(splits[splits.length - 1]?.label).toBe("42.2");
    expect(marathonScale(10000)).toBe(1);
  });

  it("has no short last row when the distance is a whole number of units", () => {
    const splits = computeSplits(evenSamples(10010, 3000), "km");
    expect(splits).toHaveLength(10);
    expect(splits.every((s) => !s.partial)).toBe(true);
  });

  it("finds the fastest whole split", () => {
    const samples: Sample[] = [
      { d: 0, t: 0 },
      { d: 1000, t: 300 },
      { d: 2000, t: 570 },
      { d: 3000, t: 880 },
      { d: 3100, t: 890 },
    ];
    const splits = computeSplits(samples, "km");
    expect(splits.map((s) => Math.round(s.seconds))).toEqual([300, 270, 310, 10]);
    expect(fastestIndex(splits)).toBe(1);
  });

  it("reads and writes clock times", () => {
    expect(parseClock("3:28:14")).toBe(12494);
    expect(formatClock(12494)).toBe("3:28:14");
    expect(parseClock("abc")).toBeNull();
    expect(parseClock("3:75:00")).toBeNull();
  });
});
