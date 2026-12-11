"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { BROWSE_PATH } from "@/lib/listing/public-listings";
import type { Pin } from "@/lib/map/places";

const SHOWN_IN_POPUP = 6;

/**
 * The current results on one map: a pin for each area, with the number of listings in it, and a pop-up that lists them. A pin is an
 * area, not an address. The list view shows the same results with all their details.
 */
export function BrowseMap({ pins, unplaced }: { pins: Pin[]; unplaced: number }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let cancelled = false;
    let remove: (() => void) | undefined;
    void import("leaflet").then(({ default: L }) => {
      if (cancelled) return;
      const map = L.map(element, { scrollWheelZoom: false, zoomSnap: 0.5 }).setView([24.86, 67.01], 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      const group = L.featureGroup();
      for (const pin of pins) {
        const icon = L.divIcon({
          className: "",
          iconSize: [40, 40],
          iconAnchor: [20, 20],
          html: `<span style="display:flex;width:40px;height:40px;align-items:center;justify-content:center;border-radius:9999px;background:#1f3d33;color:#fff;font:700 15px Inter,sans-serif;border:3px solid #fff;box-shadow:0 2px 8px rgb(0 0 0 / 30%)">${pin.listings.length}</span>`,
        });
        const marker = L.marker([pin.lat, pin.lon], { icon, title: `${pin.area}: ${pin.listings.length} ${pin.listings.length === 1 ? "listing" : "listings"}`, keyboard: true });
        // The pop-up is built from text nodes: a title is never read as markup.
        const popup = document.createElement("div");
        const heading = document.createElement("strong");
        heading.textContent = `${pin.area} · ${pin.listings.length} ${pin.listings.length === 1 ? "listing" : "listings"}`;
        popup.append(heading);
        const list = document.createElement("ul");
        list.style.cssText = "margin:6px 0 0;padding:0;list-style:none;display:grid;gap:4px";
        for (const item of pin.listings.slice(0, SHOWN_IN_POPUP)) {
          const row = document.createElement("li");
          const link = document.createElement("a");
          link.href = `${BROWSE_PATH}/${item.id}`;
          link.textContent = item.title;
          link.style.cssText = "font-weight:600;text-decoration:underline";
          const price = document.createElement("div");
          price.textContent = item.price;
          price.style.cssText = "font-size:12px;opacity:.75";
          row.append(link, price);
          list.append(row);
        }
        popup.append(list);
        if (pin.listings.length > SHOWN_IN_POPUP) {
          const more = document.createElement("div");
          more.textContent = `and ${pin.listings.length - SHOWN_IN_POPUP} more in the list`;
          more.style.cssText = "margin-top:6px;font-size:12px;opacity:.75";
          popup.append(more);
        }
        marker.bindPopup(popup, { maxWidth: 260 });
        marker.addTo(map);
        group.addLayer(marker);
      }
      if (pins.length > 0) map.fitBounds(group.getBounds(), { padding: [48, 48], maxZoom: 14 });
      remove = () => map.remove();
    });
    return () => {
      cancelled = true;
      remove?.();
    };
  }, [pins]);

  return (
    <div data-testid="browse-map">
      <div ref={box} role="region" aria-label="Map of the listings on this page" className="z-0 h-[32rem] w-full overflow-hidden rounded-2xl border border-line bg-sand max-[641px]:h-[26rem]" />
      <p className="mt-2 text-[0.8125rem] text-muted">
        Each pin is an area, with the number of listings in it from this page of results. Exact addresses are never shown.
        {unplaced > 0 && ` ${unplaced} ${unplaced === 1 ? "listing is" : "listings are"} in an area the map does not cover: see the list.`}
      </p>
    </div>
  );
}
