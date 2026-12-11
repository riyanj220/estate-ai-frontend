"use client";

import { useState } from "react";
import { BrowseMap } from "@/components/map/browse-map";
import type { Pin } from "@/lib/map/places";

type View = "list" | "map";

/** The switch between the cards and the map. The cards come from the server and are only hidden, so they stay in the page. */
export function ResultsView({ pins, unplaced, children }: { pins: Pin[]; unplaced: number; children: React.ReactNode }) {
  const [view, setView] = useState<View>("list");
  const tab = (id: View, text: string) => (
    <button
      type="button"
      aria-pressed={view === id}
      onClick={() => setView(id)}
      className="min-h-10 cursor-pointer rounded-xl px-4 py-2 text-[0.875rem] font-semibold text-muted hover:bg-bg hover:text-text aria-pressed:bg-accent aria-pressed:text-white"
    >
      {text}
    </button>
  );
  return (
    <>
      <div role="group" aria-label="How to show the results" className="mb-4 inline-flex gap-1 rounded-2xl border border-line bg-surface p-1.5" data-testid="results-view">
        {tab("list", "List")}
        {tab("map", "Map")}
      </div>
      {view === "map" && <BrowseMap pins={pins} unplaced={unplaced} />}
      <div hidden={view === "map"}>{children}</div>
    </>
  );
}
