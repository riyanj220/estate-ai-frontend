"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { components } from "@/api/schema";
import { getApi } from "@/lib/http/api";
import { withCsrf } from "@/lib/http/csrf";
import { withTimeout } from "@/lib/forms/forms";
import { decodeAmenities, sentAmenities, withAmenity, type CatalogueItem } from "@/lib/listing/amenities";
import { readListing, type ListingView } from "@/lib/listing/listing-labels";
import { failureMessage, thrownMessage } from "@/lib/http/request-errors";
import { useAmenityCatalogue } from "@/lib/reference/use-reference";
import { ChatPhotos } from "./chat-photos";

/** What most sellers of each kind of property have: shown first, never ticked for them. */
const COMMON: Record<string, string[]> = {
  plot: ["community_mosque", "nearby_mosque", "nearby_park", "nearby_school", "nearby_hospital", "community_lawn"],
  commercial: ["electricity_backup", "broadband_internet", "elevator", "lobby", "atm_in_building", "nearby_mosque"],
  home: ["electricity_backup", "nearby_mosque", "nearby_park", "nearby_school", "nearby_hospital", "broadband_internet", "elevator", "community_lawn"],
};
const CHIP = "secondary-button min-h-0 px-3 py-1.5 text-[0.8125rem]";
const SAVE_FAILED = "That could not be saved. Try again.";

/**
 * Photos and amenities, there to use at any point of the chat: neither has to wait for its question. What is ticked here is the
 * Seller's own choice, saved to the Draft at once, and the assistant then no longer asks about it.
 */
export function ListingExtras({ listingId, version, onChanged }: { listingId: string; version: number; onChanged: () => Promise<void> }) {
  const [listing, setListing] = useState<ListingView | null>(null);
  const [all, setAll] = useState(false);
  const [problem, setProblem] = useState("");
  const saving = useRef(false);
  const catalogue = useAmenityCatalogue(true);

  const load = useCallback(async (): Promise<ListingView | null> => {
    try {
      const api = await getApi();
      const { data, response } = await withTimeout((signal) =>
        api.GET("/api/v1/listings/{listing_id}", { params: { path: { listing_id: listingId } }, cache: "no-store", signal }),
      );
      return response.ok ? readListing(data) : null;
    } catch {
      return null; // the chat works without this panel
    }
  }, [listingId]);

  // `version` moves with each answered message: the chat may have filled something in.
  useEffect(() => {
    let current = true;
    void load().then((found) => {
      if (current && found) setListing(found);
    });
    return () => {
      current = false;
    };
  }, [load, version]);

  if (!listing || listing.status !== "draft") return null;
  const text = listing.details.amenities ?? "";
  const picked = decodeAmenities(text);
  const common = COMMON[listing.fields.category ?? ""] ?? COMMON.home;
  const items: CatalogueItem[] = all
    ? catalogue.items
    : catalogue.items.filter((item) => common.includes(item.code) || picked[item.code] === "present");
  const photos = listing.media.length;

  async function refresh() {
    const found = await load();
    if (found) setListing(found);
    await onChanged();
  }

  async function toggle(code: string) {
    if (saving.current) return;
    saving.current = true;
    setProblem("");
    try {
      // Read first: the chat may have changed the Draft since this panel last looked.
      const latest = await load();
      if (!latest || latest.revision === null) return setProblem(SAVE_FAILED);
      const before = latest.details.amenities ?? "";
      const next = withAmenity(before, code, decodeAmenities(before)[code] === "present" ? "" : "present");
      const api = await getApi();
      const { response } = await withCsrf((csrf) =>
        withTimeout((signal) =>
          api.PATCH("/api/v1/listings/{listing_id}", {
            params: { path: { listing_id: listingId } },
            body: { base_revision: latest.revision, fields: { amenities: sentAmenities(next) } } as components["schemas"]["ListingUpdateRequest"],
            headers: { "X-CSRFToken": csrf },
            signal,
          }),
        ),
      );
      if (!response.ok) setProblem(response.status === 409 ? SAVE_FAILED : failureMessage(response.status, response.headers.get("Retry-After")));
      await refresh();
    } catch (error) {
      setProblem(thrownMessage(error));
    } finally {
      saving.current = false;
    }
  }

  return (
    <>
      <div className="card" data-testid="extras-photos">
        <p className="mb-1 font-serif text-[1.125rem] font-semibold">Photos</p>
        <p className="mb-3 text-[0.875rem] text-muted">
          {photos === 0 ? "None yet. Add them whenever you like." : `${photos} ${photos === 1 ? "photo" : "photos"} added.`}
        </p>
        <ChatPhotos listingId={listingId} onUploaded={refresh} label="Add photos to your listing" />
      </div>
      {catalogue.items.length > 0 && (
        <div className="card" data-testid="extras-amenities">
          <p className="mb-1 font-serif text-[1.125rem] font-semibold">Amenities</p>
          <p className="mb-3 text-[0.875rem] text-muted">Tap what your property has or what is nearby.</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Amenities">
            {items.map((item) => (
              <button key={item.code} type="button" aria-pressed={picked[item.code] === "present"} className={CHIP} onClick={() => void toggle(item.code)}>
                {picked[item.code] === "present" ? "✓ " : ""}
                {item.label}
              </button>
            ))}
          </div>
          <p className="mt-3">
            <button type="button" className="text-link text-[0.875rem] font-semibold" aria-expanded={all} onClick={() => setAll((now) => !now)}>
              {all ? "Show fewer" : "Show all amenities"}
            </button>
          </p>
          {problem && (
            <p role="alert" className="mt-2 text-[0.875rem] font-semibold text-error">
              {problem}
            </p>
          )}
        </div>
      )}
    </>
  );
}
