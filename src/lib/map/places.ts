import centres from "./data/locality-centres.json";
import nearby from "./data/nearby-places.json";

/**
 * The map of a Listing is only ever that of its locality: the centre of the area and what is around it, both taken from
 * OpenStreetMap (© OpenStreetMap contributors, ODbL) and saved in this project, so no request carries a Listing's details. The exact
 * place of a property is never used or shown.
 */
export type PlaceKind = "mosque" | "school" | "hospital" | "park" | "gym";
export type Place = { kind: PlaceKind; name: string; metres: number; lat: number; lon: number };
export type Area = { name: string; lat: number; lon: number; places: Place[] };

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

const centreOf = centres as Record<string, { lat: number; lon: number }>;
const placesOf = nearby as Record<string, Place[]>;

/** The area of a locality by its name; null for one the map data does not cover. */
export function areaOf(locality: string | null): Area | null {
  const centre = locality ? centreOf[locality] : undefined;
  return locality && centre ? { name: locality, lat: centre.lat, lon: centre.lon, places: placesOf[locality] ?? [] } : null;
}

/** "350 m", or "1.2 km" from a kilometre on. */
export function distanceText(metres: number): string {
  return metres < 1000 ? `${metres} m` : `${(metres / 1000).toFixed(1)} km`;
}

/** One pin of the browse map: an area and the listings of the current results that are in it. */
export type Pin = { area: string; lat: number; lon: number; listings: { id: string; title: string; price: string }[] };

/**
 * The results grouped by area, one pin each. A listing sits in its locality, never at a point of its own, so the pin says how many are
 * there rather than pretending to a position. `unplaced` counts those whose locality the map data does not cover.
 */
export function pinsOf(items: { id: string; title: string; price: string; locality: string | null }[]): { pins: Pin[]; unplaced: number } {
  const pins = new Map<string, Pin>();
  let unplaced = 0;
  for (const item of items) {
    const area = areaOf(item.locality);
    if (!area) {
      unplaced += 1;
      continue;
    }
    const pin = pins.get(area.name) ?? { area: area.name, lat: area.lat, lon: area.lon, listings: [] };
    pin.listings.push({ id: item.id, title: item.title, price: item.price });
    pins.set(area.name, pin);
  }
  return { pins: [...pins.values()], unplaced };
}
