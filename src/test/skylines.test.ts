import { describe, expect, it } from "vitest";
import { coverCrop, PHOTO_WASH, skylineHeight } from "@/lib/poster";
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

describe("event photo", () => {
  it("fills the poster from the middle of a wide photo without stretching it", () => {
    const c = coverCrop(4000, 3000, 3000, 4000);
    expect(c.h).toBeCloseTo(3000, 5);
    expect(c.w).toBeCloseTo(2250, 5);
    expect(c.x).toBeCloseTo(875, 5);
    expect(c.y).toBeCloseTo(0, 5);
    expect(c.w / c.h).toBeCloseTo(3000 / 4000, 8);
  });

  it("fills the poster from the middle of a tall photo", () => {
    const c = coverCrop(1000, 3000, 2160, 3840);
    expect(c.w).toBeCloseTo(1000, 5);
    expect(c.x).toBeCloseTo(0, 5);
    expect(c.y).toBeCloseTo((3000 - 1000 * (3840 / 2160)) / 2, 5);
  });

  it("covers a subtle photo with more poster colour than a strong one", () => {
    expect(PHOTO_WASH.subtle).toBeGreaterThan(PHOTO_WASH.balanced);
    expect(PHOTO_WASH.balanced).toBeGreaterThan(PHOTO_WASH.strong);
  });
});
