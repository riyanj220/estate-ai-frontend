"use client";

import { useEffect, useState } from "react";
import { canOwnListings } from "@/lib/account/account";
import { useSession } from "@/lib/auth/session";
import { withTimeout } from "@/lib/forms/forms";
import { getApi } from "@/lib/http/api";

// The public projection names no owner, so the owner-only read answers it: 200 is the reader's own Listing.
const asked = new Map<string, Promise<boolean>>();

async function readOwnership(listingId: string): Promise<boolean> {
  try {
    const api = await getApi();
    const { response } = await withTimeout((signal) => api.GET("/api/v1/listings/{listing_id}", { params: { path: { listing_id: listingId } }, cache: "no-store", signal }));
    return response.ok;
  } catch {
    return false; // the backend still refuses the action
  }
}

/** Whether the signed-in reader owns this public Listing; null while that is not yet known. */
export function useOwnListing(listingId: string): boolean | null {
  const { status, account } = useSession();
  const accountId = status === "signed_in" && account && canOwnListings(account.account_type) ? account.id : null;
  const key = accountId && `${accountId}:${listingId}`;
  const [answer, setAnswer] = useState<{ key: string; own: boolean } | null>(null);

  useEffect(() => {
    if (!key) return;
    let current = true;
    let request = asked.get(key);
    if (!request) {
      request = readOwnership(listingId);
      asked.set(key, request);
      // Only shared while it is running: the next page asks again.
      void request.finally(() => asked.delete(key));
    }
    void request.then((own) => current && setAnswer({ key, own }));
    return () => {
      current = false;
    };
  }, [key, listingId]);

  if (!key) return false;
  return answer?.key === key ? answer.own : null;
}
