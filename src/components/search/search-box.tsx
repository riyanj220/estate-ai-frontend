"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAiNotice } from "@/components/ai/ai-notice";
import { ListingCard } from "@/components/listing/listing-card";
import { MatchWhy } from "@/components/search/match-why";
import { VoiceSearch } from "@/components/search/voice-search";
import { getApi } from "@/lib/http/api";
import { withCsrf } from "@/lib/http/csrf";
import { REJECTED_ERROR, withTimeout } from "@/lib/forms/forms";
import { browseHref } from "@/lib/search/listing-filters";
import { failureMessage, thrownMessage } from "@/lib/http/request-errors";
import { SEARCH_MAX_CHARS, readSearchAnswer, type SearchAnswer } from "@/lib/search/search";

// The typed request survives a full page load (the filter form is one) in this tab only. It is never put in an address.
const STORAGE_KEY = "estateai.search-text";
const USE_FILTERS = "You can use the filters below instead.";

type Outcome = { kind: "idle" } | { kind: "failed"; message: string; unsupported: string[] } | { kind: "searched"; answer: SearchAnswer };

/**
 * Search in plain words (Stories 6.1 and 6.2). One AI call turns the request into filters, which become the page address: the results,
 * the removable filter entries and every later change are the ordinary filters, with no AI. The input has no `name`, so even a native
 * submit before the page is ready sends no text. A spoken request (Story 6.3) only fills the box.
 */
export function SearchBox({ path }: { path: string }) {
  const router = useRouter();
  const { withNotice, notice } = useAiNotice();
  const input = useRef<HTMLInputElement>(null);
  const running = useRef(false);
  // The request the next one refines ("cheaper", "one more bedroom"); null when the next search starts afresh.
  const refining = useRef<string | null>(null);
  const lastQuery = useRef("");
  const [isRefining, setRefining] = useState(false);
  const [working, setWorking] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>({ kind: "idle" });
  const [empty, setEmpty] = useState(false);

  // On the home page the box sits behind a summary line: opening it puts the cursor in it.
  useEffect(() => {
    const details = input.current?.closest("details");
    if (!details) return;
    const onToggle = () => {
      if (details.open) input.current?.focus();
    };
    details.addEventListener("toggle", onToggle);
    return () => details.removeEventListener("toggle", onToggle);
  }, []);

  useEffect(() => {
    try {
      const kept = window.sessionStorage.getItem(STORAGE_KEY);
      if (kept && input.current && !input.current.value) input.current.value = kept;
    } catch {
      // storage is a convenience only
    }
  }, []);

  function keep(text: string) {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, text);
    } catch {
      // storage is a convenience only
    }
  }

  /** A spoken request lands in the box, to be read and edited: nothing is searched until Search is pressed. */
  function heard(text: string) {
    if (!input.current) return;
    input.current.value = text.slice(0, SEARCH_MAX_CHARS);
    keep(input.current.value);
    setEmpty(false);
    setOutcome({ kind: "idle" });
    input.current.focus();
  }

  const fail = (message: string, unsupported: string[] = []) => setOutcome({ kind: "failed", message, unsupported });

  function refine() {
    refining.current = lastQuery.current;
    setRefining(true);
    if (input.current) input.current.value = "";
    input.current?.focus();
  }

  function startOver() {
    refining.current = null;
    setRefining(false);
    if (input.current) input.current.value = "";
    keep("");
    setOutcome({ kind: "idle" });
    input.current?.focus();
  }

  async function search(query: string) {
    if (running.current) return;
    running.current = true;
    setWorking(true);
    setOutcome({ kind: "idle" });
    try {
      const api = await getApi();
      // Longer than the server's own 12 second limit on the AI call.
      const { data, response } = await withCsrf((csrf) =>
        withTimeout((signal) => api.POST("/api/v1/public/search", { body: refining.current ? { query, previous: refining.current } : { query }, headers: { "X-CSRFToken": csrf }, signal })),
      );
      if (!response.ok) return fail(`${failureMessage(response.status, response.headers.get("Retry-After"))} ${USE_FILTERS}`);
      const answer = readSearchAnswer(data);
      if (!answer) return fail(`${REJECTED_ERROR} ${USE_FILTERS}`);
      if (!answer.interpreted) return fail(answer.message || `${REJECTED_ERROR} ${USE_FILTERS}`, answer.unsupported);
      lastQuery.current = query;
      refining.current = null;
      setRefining(false);
      setOutcome({ kind: "searched", answer });
      router.push(browseHref(path, answer.params), { scroll: false });
    } catch (error) {
      fail(`${thrownMessage(error)} ${USE_FILTERS}`);
    } finally {
      running.current = false;
      setWorking(false);
    }
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const query = input.current?.value.trim() ?? "";
    setEmpty(!query);
    if (!query) return input.current?.focus();
    keep(query);
    withNotice(() => void search(query));
  }

  const unsupported = outcome.kind === "searched" ? outcome.answer.unsupported : outcome.kind === "failed" ? outcome.unsupported : [];

  return (
    <section className="card filter-form border-accent/20 bg-surface" aria-label="Search by description" data-testid="search-box">
      <form onSubmit={onSubmit} noValidate>
        <div className="field m-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="text-gold">✦</span>
            <label className="mb-0 text-[1.0625rem]" htmlFor="search-text">Describe what you are looking for</label>
          </div>
          <p className="hint mb-3.5" id="search-hint">
            For example: house for sale in Clifton under 5 crore, at least 4 bedrooms, near a park. English, Urdu and Roman Urdu both work.
          </p>
          {empty && (
            <p className="field-error" id="search-error">
              Describe what you are looking for.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
          <input
            ref={input}
            id="search-text"
            type="text"
            placeholder={isRefining ? "Change something: cheaper, one more bedroom…" : "Type here what you want…"}
            dir="auto"
            className="search-glass order-1 w-auto flex-[1_1_18rem] placeholder:text-muted max-[641px]:basis-full"
            maxLength={SEARCH_MAX_CHARS}
            autoComplete="off"
            enterKeyHint="search"
            aria-describedby={empty ? "search-error search-hint" : "search-hint"}
            aria-invalid={empty || undefined}
            onChange={(event) => keep(event.target.value)}
          />
            <VoiceSearch withNotice={withNotice} onTranscript={heard} />
            <button type="submit" className="primary-button order-3 m-0 min-h-13 min-w-30 whitespace-nowrap max-[641px]:flex-auto" aria-disabled={working || undefined}>
              Search
            </button>
          </div>
        </div>
      </form>
      <div role="status" className="[&_p]:mt-3.5 [&_p]:text-[0.9375rem] [&_p]:text-muted [&_ul]:mt-1">
        {working && (
          <p data-testid="search-progress" className="busy-line">
            <span className="spinner" aria-hidden="true" />
            Reading your request…
          </p>
        )}
        {outcome.kind === "failed" && <p data-testid="search-fallback">{outcome.message}</p>}
        {outcome.kind === "searched" && outcome.answer.understood && (
          <p data-testid="search-understood-sentence" dir="auto" className="text-ink!">
            <span className="font-semibold">We understood:</span> {outcome.answer.understood}
          </p>
        )}
        {outcome.kind === "searched" && outcome.answer.question && (
          <p data-testid="search-question" dir="auto">
            {outcome.answer.question}
          </p>
        )}
        {outcome.kind === "searched" && (
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <button type="button" className="secondary-button min-h-0 px-3 py-1.5 text-sm" onClick={refine} data-testid="search-refine">
              Change this search
            </button>
            <button type="button" className="secondary-button min-h-0 px-3 py-1.5 text-sm" onClick={startOver}>
              Start over
            </button>
          </p>
        )}
        {outcome.kind === "searched" && (
          <p data-testid="search-understood">
            {outcome.answer.params.size > 0
              ? "Your request is now the filters below. Remove or change any of them; that does not use AI."
              : "None of your request could be used as a filter, so all listings are shown."}
          </p>
        )}
        {unsupported.length > 0 && (
          <div data-testid="search-unsupported">
            <p>Not searched for:</p>
            <ul>
              {unsupported.map((phrase) => (
                <li key={phrase}>{phrase}</li>
              ))}
            </ul>
          </div>
        )}
        {outcome.kind === "searched" &&
          outcome.answer.notices.map((text) => (
            <p className="hint" key={text}>
              {text}
            </p>
          ))}
      </div>
      {outcome.kind === "searched" && outcome.answer.matches.length > 0 && (
        <div className="mt-5" data-testid="search-matches">
          <h2 className="text-[1.0625rem] font-semibold">Best matches for what you described</h2>
          <p className="hint mb-3" dir="auto">
            Ranked by meaning: {outcome.answer.meaning}. Every one satisfies your filters; the full results are below.
          </p>
          <ul className="browse-grid" aria-label="Best matches">
            {outcome.answer.matches.map((card) => (
              <ListingCard key={card.listing.id} card={card} testId="match-card">
                <MatchWhy listingId={card.listing.id} meaning={outcome.answer.meaning} />
              </ListingCard>
            ))}
          </ul>
        </div>
      )}
      {notice}
    </section>
  );
}
