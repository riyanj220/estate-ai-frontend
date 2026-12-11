"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { AREA_RADIUS_M, KINDS, KIND_TEXT, distanceText, type Area } from "@/lib/map/places";

/**
 * The approximate area of a Listing on an OpenStreetMap map, with the places found around it. A circle, never a pin: the property's
 * exact place is not used. The page scrolls over the map (no wheel zoom) and everything on it is also in the list beneath.
 */
export function ListingMap({ area }: { area: Area }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let cancelled = false;
    let remove: (() => void) | undefined;
    void import("leaflet").then(({ default: L }) => {
      if (cancelled) return;
      // A first view before anything is drawn: a circle can only measure itself on a map that has one.
      const map = L.map(element, { scrollWheelZoom: false, zoomSnap: 0.5 }).setView([area.lat, area.lon], 15);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      const circle = L.circle([area.lat, area.lon], { radius: AREA_RADIUS_M, color: "#1f3d33", weight: 2, fillColor: "#1f3d33", fillOpacity: 0.16 }).addTo(map);
      const shown = L.featureGroup([circle]);
      for (const place of area.places) {
        const marker = L.circleMarker([place.lat, place.lon], { radius: 7, color: "#ffffff", weight: 2, fillColor: KIND_TEXT[place.kind].colour, fillOpacity: 1 });
        marker.bindTooltip(`${place.name}, ${distanceText(place.metres)}`);
        marker.addTo(map);
        shown.addLayer(marker);
      }
      map.fitBounds(shown.getBounds(), { padding: [24, 24], maxZoom: 16 });
      remove = () => map.remove();
    });
    return () => {
      cancelled = true;
      remove?.();
    };
  }, [area]);

  return (
    <section className="card" aria-labelledby="listing-map-title" data-testid="listing-map">
      <h2 id="listing-map-title" className="section-title mb-1">
        Location
      </h2>
      <p className="mb-3 text-[0.875rem] text-muted">
        {area.name}. The circle shows the approximate area, not the exact address.
      </p>
      <div ref={box} role="region" aria-label={`Map of the area of ${area.name}`} className="z-0 h-72 w-full overflow-hidden rounded-xl border border-line bg-sand" />
      {area.places.length > 0 ? (
        <div className="mt-4" data-testid="nearby-places">
          <h3 className="mb-2 text-[0.8125rem] font-bold tracking-[0.08em] text-muted uppercase">Nearby places found on the map</h3>
          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {KINDS.map((kind) => {
              const found = area.places.filter((place) => place.kind === kind);
              return (
                found.length > 0 && (
                  <div key={kind}>
                    <p className="mb-1 flex items-center gap-2 text-[0.9375rem] font-semibold">
                      <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: KIND_TEXT[kind].colour }} />
                      {KIND_TEXT[kind].plural}
                    </p>
                    <ul className="m-0 list-none space-y-0.5 p-0 text-[0.875rem] text-muted">
                      {found.map((place) => (
                        <li key={`${place.name}-${place.metres}`}>
                          {place.name} <span className="whitespace-nowrap">· {distanceText(place.metres)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              );
            })}
          </div>
          <p className="mt-3 text-[0.8125rem] text-muted">Distances are from the middle of the area. Places come from OpenStreetMap and may be incomplete.</p>
        </div>
      ) : (
        <p className="mt-3 text-[0.875rem] text-muted">No nearby places are recorded for this area on the map.</p>
      )}
    </section>
  );
}
