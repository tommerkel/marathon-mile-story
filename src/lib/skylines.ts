import type { Skyline } from "./poster";

/** Cities with a skyline, and the words in a race name that point to each. */
export const SKYLINE_CITIES: { id: string; name: string; match: string[] }[] = [
  { id: "amsterdam", name: "Amsterdam", match: ["amsterdam"] },
  { id: "athens", name: "Athens", match: ["athens", "athen"] },
  { id: "barcelona", name: "Barcelona", match: ["barcelona"] },
  { id: "berlin", name: "Berlin", match: ["berlin"] },
  { id: "boston", name: "Boston", match: ["boston"] },
  { id: "cape-town", name: "Cape Town", match: ["cape town", "kapstadt"] },
  { id: "chicago", name: "Chicago", match: ["chicago"] },
  { id: "cologne", name: "Cologne", match: ["cologne", "köln", "koeln"] },
  { id: "copenhagen", name: "Copenhagen", match: ["copenhagen", "kopenhagen", "københavn"] },
  { id: "dublin", name: "Dublin", match: ["dublin"] },
  { id: "frankfurt", name: "Frankfurt", match: ["frankfurt"] },
  { id: "hamburg", name: "Hamburg", match: ["hamburg"] },
  { id: "lisbon", name: "Lisbon", match: ["lisbon", "lissabon", "lisboa"] },
  { id: "london", name: "London", match: ["london"] },
  { id: "los-angeles", name: "Los Angeles", match: ["los angeles"] },
  { id: "madrid", name: "Madrid", match: ["madrid"] },
  { id: "manchester", name: "Manchester", match: ["manchester"] },
  { id: "munich", name: "Munich", match: ["munich", "münchen", "muenchen"] },
  { id: "new-york", name: "New York", match: ["new york", "nyc"] },
  { id: "paris", name: "Paris", match: ["paris"] },
  { id: "prague", name: "Prague", match: ["prague", "prag", "praha"] },
  { id: "rome", name: "Rome", match: ["rome", "roma", "rom "] },
  { id: "rotterdam", name: "Rotterdam", match: ["rotterdam"] },
  { id: "seville", name: "Seville", match: ["seville", "sevilla"] },
  { id: "stockholm", name: "Stockholm", match: ["stockholm"] },
  { id: "sydney", name: "Sydney", match: ["sydney"] },
  { id: "tokyo", name: "Tokyo", match: ["tokyo", "tokio"] },
  { id: "valencia", name: "Valencia", match: ["valencia"] },
  { id: "vienna", name: "Vienna", match: ["vienna", "wien"] },
  { id: "zurich", name: "Zurich", match: ["zurich", "zürich", "zuerich"] },
];

/** The city whose skyline fits a race name such as "Berlin Marathon", or null when none does. */
export function skylineCityFor(race: string): string | null {
  const text = `${race.toLowerCase().trim()} `;
  if (!text.trim()) return null;
  return SKYLINE_CITIES.find((c) => c.match.some((word) => text.includes(word)))?.id ?? null;
}

// Each skyline is its own small file, fetched only when a visitor picks that city.
const files = import.meta.glob<Skyline>("../assets/skylines/*.json", { import: "default" });

export async function loadSkyline(id: string): Promise<Skyline | null> {
  const load = files[`../assets/skylines/${id}.json`];
  return load ? load() : null;
}
