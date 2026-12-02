"use client";

import { useRef, useState } from "react";
import { getApi } from "@/lib/http/api";
import { withCsrf } from "@/lib/http/csrf";
import { withTimeout } from "@/lib/forms/forms";

type State = { kind: "idle" } | { kind: "working" } | { kind: "shown"; sentence: string } | { kind: "failed" };

/** "Why this match?": the sentence of the Listing's own description closest to what the buyer wished. Asked only when pressed. */
export function MatchWhy({ listingId, meaning }: { listingId: string; meaning: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const running = useRef(false);

  async function ask() {
    if (running.current) return;
    running.current = true;
    setState({ kind: "working" });
    try {
      const api = await getApi();
      const { data, response } = await withCsrf((csrf) =>
        withTimeout((signal) => api.POST("/api/v1/public/search/why", { body: { listing_id: listingId, meaning }, headers: { "X-CSRFToken": csrf }, signal })),
      );
      const sentence = response.ok && typeof data?.sentence === "string" ? data.sentence : null;
      setState(sentence === null ? { kind: "failed" } : { kind: "shown", sentence });
    } catch {
      setState({ kind: "failed" });
    } finally {
      running.current = false;
    }
  }

  return (
    <div className="relative z-10 text-[0.8125rem]" role="status">
      {state.kind === "idle" && (
        <button type="button" className="secondary-button min-h-0 px-3 py-1 text-[0.8125rem]" onClick={() => void ask()}>
          Why this match?
        </button>
      )}
      {state.kind === "working" && <p className="busy-line">Looking…</p>}
      {state.kind === "shown" && (
        <p dir="auto" data-testid="match-why">
          {state.sentence ? <>It says: “{state.sentence}”</> : "Nothing in its description stands out for that wish; it was ranked on its overall text."}
        </p>
      )}
      {state.kind === "failed" && <p className="text-muted">Could not say right now.</p>}
    </div>
  );
}
