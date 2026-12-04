import { describe, expect, it } from "vitest";
import { skylineHeight } from "@/lib/poster";
import { loadSkyline, SKYLINE_CITIES, skylineCityFor } from "@/lib/skylines";

describe("city skylines", () => {
  it("picks the city from the race name", () => {
    expect(skylineCityFor("Berlin Marathon")).toBe("berlin");
    expect(skylineCityFor("New York City Marathon")).toBe("new-york");
    expect(skylineCityFor("Athens Authentic Marathon")).toBe("athens");
  });

  it("offers no skyline for a race in a city without one", () => {
    expect(skylineCityFor("Midnight Sun Marathon")).toBeNull();
    expect(skylineCityFor("")).toBeNull();
  });

  it("has a drawing for every city it offers", async () => {
    for (const city of SKYLINE_CITIES) {
      const sky = await loadSkyline(city.id);
      expect(sky?.d.length ?? 0, city.name).toBeGreaterThan(100);
    }
  });

  it("spans the whole width and never takes more than 24% of it in height", () => {
    expect(skylineHeight(3000, { w: 1600, h: 320, d: "" })).toBeCloseTo(600, 5);
    expect(skylineHeight(3000, { w: 1600, h: 800, d: "" })).toBeCloseTo(720, 5);
    expect(skylineHeight(3000, null)).toBe(0);
  });
});
