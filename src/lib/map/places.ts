/**
 * The map of a Listing is only ever that of its locality: the centre of the area and what is around it, both from OpenStreetMap
 * (© OpenStreetMap contributors, ODbL), stored and served by the backend (`GET /api/v1/public/areas`). The exact place of a property
 * is never used or shown. A locality with no stored map simply has none.
 */
export type PlaceKind = "mosque" | "school" | "hospital" | "park" | "gym";
export type Place = { kind: PlaceKind; name: string; metres: number; lat: number; lon: number };
export type Area = { id: string; name: string; lat: number; lon: number; places: Place[] };

/** The circle drawn on the map: an area, not an address. */
export const AREA_RADIUS_M = 600;

export const KIND_TEXT: Record<PlaceKind, { plural: string; colour: string }> = {
  mosque: { plural: "Mosques", colour: "#1f6f4a" },
  school: { plural: "Schools", colour: "#2563a8" },
  hospital: { plural: "Hospitals", colour: "#b42318" },
  park: { plural: "Parks", colour: "#6a9a1f" },
  gym: { plural: "Gyms", colour: "#c2680a" },
};
export const KINDS = Object.keys(KIND_TEXT) as PlaceKind[];

const isCoordinate = (value: unknown, limit: number): value is number => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;

function readPlace(value: unknown): Place | null {
  if (typeof value !== "object" || value === null) return null;
  const { kind, name, metres, lat, lon } = value as Record<string, unknown>;
  if (typeof kind !== "string" || !Object.hasOwn(KIND_TEXT, kind) || typeof name !== "string") return null;
  if (typeof metres !== "number" || !isCoordinate(lat, 90) || !isCoordinate(lon, 180)) return null;
  return { kind: kind as PlaceKind, name, metres, lat, lon };
}

/** The areas of an answer; anything that cannot be drawn is left out. */
export function readAreas(value: unknown): Area[] {
  const items = typeof value === "object" && value !== null ? (value as { items?: unknown }).items : null;
  if (!Array.isArray(items)) return [];
  return items.flatMap((item) => {
    const { locality_id: id, name, lat, lon, places } = (item ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || typeof name !== "string" || !isCoordinate(lat, 90) || !isCoordinate(lon, 180)) return [];
    return [{ id, name, lat, lon, places: Array.isArray(places) ? places.flatMap((place) => readPlace(place) ?? []) : [] }];
  });
}

/** "350 m", or "1.2 km" from a kilometre on. */
export function distanceText(metres: number): string {
  return metres < 1000 ? `${metres} m` : `${(metres / 1000).toFixed(1)} km`;
}

/** One pin of the browse map: an area and the listings of the current results that are in it. */
export type Pin = { area: string; lat: number; lon: number; listings: { id: string; title: string; price: string }[] };

/**
 * The results grouped by area, one pin each. A listing sits in its locality, never at a point of its own, so the pin says how many are
 * there rather than pretending to a position. `unplaced` counts those whose locality has no stored map.
 */
export function pinsOf(items: { id: string; title: string; price: string; localityId: string | null }[], areas: Area[]): { pins: Pin[]; unplaced: number } {
  const known = new Map(areas.map((area) => [area.id, area]));
  const pins = new Map<string, Pin>();
  let unplaced = 0;
  for (const item of items) {
    const area = item.localityId ? known.get(item.localityId) : undefined;
    if (!area) {
      unplaced += 1;
      continue;
    }
    const pin = pins.get(area.id) ?? { area: area.name, lat: area.lat, lon: area.lon, listings: [] };
    pin.listings.push({ id: item.id, title: item.title, price: item.price });
    pins.set(area.id, pin);
  }
  return { pins: [...pins.values()], unplaced };
}
