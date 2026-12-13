"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { components } from "@/api/schema";
import { useAiNotice } from "@/components/ai/ai-notice";
import { getApi } from "@/lib/http/api";
import { TURN_TIMEOUT_MS } from "@/lib/ai/assistant";
import { withCsrf } from "@/lib/http/csrf";
import { readErrorBody, withTimeout } from "@/lib/forms/forms";
import { detailLabel } from "@/lib/listing/listing-details";
import { isListingId, readListing, type ListingView } from "@/lib/listing/listing-labels";
import { LISTINGS_PATH, LISTING_NOT_FOUND, signInPathFor } from "@/lib/listing/listing-messages";
import { failureMessage, thrownMessage } from "@/lib/http/request-errors";
import {
  CHANGED_ELSEWHERE,
  CONFIRM_REFUSED,
  DESCRIPTION_FAILED,
  DESCRIPTION_NOTHING,
  DESCRIPTION_OUTCOMES,
  DESCRIPTION_OWN,
  DESCRIPTION_REFUSED,
  DESCRIPTION_SAVED,
  DESCRIPTION_WRITTEN,
  NOT_A_DRAFT_REVIEW,
  WRITE_YOURSELF,
  readUnconfirmed,
  reviewFields,
  reviewName,
  reviewValue,
} from "@/lib/listing/review";
import { usePageshowRecheck } from "@/lib/auth/use-pageshow-recheck";
import { ProfileLoadState, useResourceLoad, type ProfileFetch } from "@/lib/account/use-profile-load";
import { useAmenityCatalogue, useLocationLists } from "@/lib/reference/use-reference";
import { useRegistry, type Registry } from "@/lib/listing/use-registry";
import type { Latest } from "../draft-editor";
import { ImagesSection } from "../images-section";
import { PublishSection, PublishedAllowance } from "../publish-section";

const HEADING_ID = "review-title";

type Draft = { listing: ListingView; revision: number; unconfirmed: string[] };
type Loaded = { draft: Draft | null };
type Claim = components["schemas"]["AssistantClaim"];

function readDraft(data: unknown): Draft | null {
  const listing = readListing(data);
  return listing && listing.revision !== null ? { listing, revision: listing.revision, unconfirmed: readUnconfirmed(data) } : null;
}

async function fetchDraft(id: string): Promise<ProfileFetch<Loaded>> {
  if (!isListingId(id)) return { kind: "ready", profile: { draft: null } };
  try {
    const api = await getApi();
    const { data, response } = await withTimeout((signal) =>
      api.GET("/api/v1/listings/{listing_id}", { params: { path: { listing_id: id } }, cache: "no-store", signal }),
    );
    if (response.ok) {
      const draft = readDraft(data);
      return draft ? { kind: "ready", profile: { draft } } : { kind: "error" };
    }
    if (response.status === 401) return "gone";
    if ([400, 403, 404, 422].includes(response.status)) return { kind: "ready", profile: { draft: null } };
    return { kind: "error", message: failureMessage(response.status, response.headers.get("Retry-After")) };
  } catch (error) {
    return { kind: "error", message: thrownMessage(error) };
  }
}

/**
 * The review of a Draft (Stories 5.12 and 5.13): a preview of the whole listing with its photos, and one click by the owner that
 * confirms every value on it (what the assistant filled in counts only then) and publishes it. The description can be written by the
 * assistant or by hand.
 */
export function ReviewClient({ id, admin, ai }: { id: string; admin: boolean; ai: boolean }) {
  const signInPath = signInPathFor(`${LISTINGS_PATH}/${id}/review`, admin);
  const { load, read, retry, sessionGone } = useResourceLoad<Loaded>(() => fetchDraft(id), HEADING_ID, { signInPath, refreshOnFocus: false });
  usePageshowRecheck(signInPath, () => void read(false));
  const registry = useRegistry(signInPath);
  const back = isListingId(id) ? `${LISTINGS_PATH}/${id}` : LISTINGS_PATH;
  const assistant = ai && isListingId(id) ? `${back}/assistant` : null;
  const reviewing = load.kind === "ready" && load.profile.draft?.listing.status === "draft" && registry.status === "ready";
  return (
    <div className="app-wide">
      <header className="mb-6 border-b border-line pb-5">
        <p className="eyebrow mb-2">Draft check</p>
        <h1 id={HEADING_ID} tabIndex={-1} className="page-title mb-0">
          Review your listing
        </h1>
      </header>
      {load.kind !== "ready" ? (
        <ProfileLoadState load={load} onRetry={retry} noun="draft" />
      ) : !load.profile.draft ? (
        <p className="card" data-testid="review-refusal">
          {LISTING_NOT_FOUND}
        </p>
      ) : load.profile.draft.listing.status !== "draft" ? (
        <p className="card" data-testid="review-refusal">
          {NOT_A_DRAFT_REVIEW}
        </p>
      ) : registry.status !== "ready" ? (
        <div className="card space-y-3">
          <div className="flex items-center gap-2.5 text-[0.875rem] font-medium text-muted">
            {registry.status === "loading" && <span className="spinner" aria-hidden="true" />}
            <p role="status">{registry.status === "loading" ? "Loading the fields…" : "The fields could not be loaded."}</p>
          </div>
          {registry.status === "error" && (
            <button type="button" className="secondary-button" onClick={registry.retry}>
              Retry
            </button>
          )}
        </div>
      ) : (
        <Review
          initial={load.profile.draft}
          registry={registry.registry}
          ai={ai}
          back={back}
          assistant={assistant}
          signInPath={signInPath}
          onSessionGone={sessionGone}
        />
      )}
      {!reviewing && (
        <div className="mt-6">
          <Link href={back} className={SECONDARY_LINK}>
            Back
          </Link>
        </div>
      )}
    </div>
  );
}

const SECONDARY_LINK = "secondary-button inline-flex items-center justify-center no-underline";

function Review({
  initial,
  registry,
  ai,
  back,
  assistant,
  signInPath,
  onSessionGone,
}: {
  initial: Draft;
  registry: Registry;
  ai: boolean;
  back: string;
  assistant: string | null;
  signInPath: string;
  onSessionGone: () => Promise<void>;
}) {
  const router = useRouter();
  const { withNotice, notice } = useAiNotice();
  const [draft, setDraft] = useState(initial);
  const [text, setText] = useState(initial.listing.fields.description ?? "");
  const [message, setMessage] = useState("");
  const [claims, setClaims] = useState<Claim[]>([]);
  const [leftOut, setLeftOut] = useState<string[]>([]);
  const [askReplace, setAskReplace] = useState(false);
  const [busy, setBusy] = useState("");
  const [imagesBusy, setImagesBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);
  const [imagesError, setImagesError] = useState("");
  const running = useRef(false);
  const status = useRef<HTMLParagraphElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const { listing, revision, unconfirmed } = draft;
  const { category } = listing.fields;
  const cityId = listing.details.city ?? "";
  const lists = useLocationLists(cityId, cityId !== "");
  const catalogue = useAmenityCatalogue((listing.details.amenities ?? "") !== "");
  const names = {
    city: cityId ? lists.nameOf("city", cityId) : null,
    locality: listing.details.locality ? lists.nameOf("locality", listing.details.locality) : null,
    amenities: catalogue.items,
  };
  const saved = listing.fields.description ?? "";
  const dirty = text !== saved;
  const shown = reviewFields(listing, registry, unconfirmed);
  /** The values on this page that the assistant filled in and the owner has not confirmed yet. */
  const pending = shown.filter((field) => unconfirmed.includes(field) && reviewValue(listing, field, names) !== null);

  /** Shows the outcome and moves focus to it: the control that caused it may be gone. */
  function say(sentence: string) {
    setMessage(sentence);
    queueMicrotask(() => status.current?.focus());
  }

  function accept(next: Draft) {
    setDraft(next);
    setText(next.listing.fields.description ?? "");
  }

  /** One action at a time; 401, a stale revision and a thrown request are handled the same way for each. */
  async function run(name: string, action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(name);
    setMessage("");
    try {
      await action();
    } catch (error) {
      if (mounted.current) say(name === "write" ? `${thrownMessage(error)} ${WRITE_YOURSELF}` : thrownMessage(error));
    } finally {
      running.current = false;
      if (mounted.current) setBusy("");
    }
  }

  async function failed(response: Response) {
    if (response.status === 401) {
      await onSessionGone();
      router.replace(signInPath);
      return;
    }
    if (response.status === 409) {
      const latest = await fetchDraft(listing.id);
      if (latest !== "gone" && latest.kind === "ready" && latest.profile.draft) accept(latest.profile.draft);
      say(CHANGED_ELSEWHERE);
      return;
    }
    say(failureMessage(response.status, response.headers.get("Retry-After")));
  }

  /** Confirms the named values in one request; the Draft as it then is, or null when it was refused (the reason is shown). */
  async function confirmFields(fields: string[]): Promise<Draft | null> {
    if (fields.length === 0) return draft;
    const api = await getApi();
    const { data, response } = await withCsrf((csrf) =>
      withTimeout((signal) =>
        api.POST("/api/v1/listings/{listing_id}/confirm", {
          params: { path: { listing_id: listing.id } },
          body: { base_revision: revision, fields },
          headers: { "X-CSRFToken": csrf },
          signal,
        }),
      ),
    );
    const next = response.ok ? readDraft(data) : null;
    if (next) {
      // Text typed but not saved stays.
      setDraft(next);
      if (!dirty) setText(next.listing.fields.description ?? "");
    } else if (response.status === 400) say(CONFIRM_REFUSED);
    else await failed(response);
    return next;
  }

  /** The owner has seen the preview: the same click that publishes first confirms everything on it. */
  async function confirmAll(): Promise<number | null> {
    let ready: number | null = null;
    setImagesError("");
    await run("proceed", async () => {
      const description = saved && unconfirmed.includes("description") ? ["description"] : [];
      ready = (await confirmFields([...pending, ...description]))?.revision ?? null;
    });
    return ready;
  }

  /** The server named what is missing: said here, the photos next to the photo picker. */
  function missing(fields: Record<string, string[]>): boolean {
    const names = Object.keys(fields);
    if (names.length === 0) return false;
    if (names.includes("images")) setImagesError("Add at least one photo before publishing.");
    const wanted = names.map((name) => (name === "images" ? "at least one photo" : reviewName(name, category)));
    say(`Still needed before publishing: ${wanted.join(", ")}.`);
    return true;
  }

  async function sessionLost() {
    await onSessionGone();
    router.replace(signInPath);
  }

  async function readLatest(): Promise<Latest> {
    const answer = await fetchDraft(listing.id);
    if (answer === "gone") return { kind: "gone" };
    if (answer.kind !== "ready") return { kind: "error" };
    return answer.profile.draft ? { kind: "found", listing: answer.profile.draft.listing } : { kind: "missing" };
  }

  /** A photo was added, moved or removed: take the Listing's newer revision (an older answer arriving late is ignored). */
  function applyImages(next: ListingView) {
    const newer = next.revision;
    if (next.id !== listing.id || newer === null) return;
    setImagesError("");
    setDraft((now) => (newer < now.revision ? now : { ...now, listing: next, revision: newer }));
  }

  /** 409 on publish: read the Draft again and say so. */
  async function reread(): Promise<"published" | "unchanged" | "handled"> {
    const answer = await fetchDraft(listing.id);
    if (answer === "gone") {
      await sessionLost();
      return "handled";
    }
    const next = answer.kind === "ready" ? answer.profile.draft : null;
    if (next?.listing.status === "published") {
      setPublished(true);
      return "published";
    }
    if (next) accept(next);
    return "unchanged";
  }

  const save = () =>
    run("save", async () => {
      const api = await getApi();
      const { data, response } = await withCsrf((csrf) =>
        withTimeout((signal) =>
          api.PATCH("/api/v1/listings/{listing_id}", {
            params: { path: { listing_id: listing.id } },
            body: { base_revision: revision, fields: { description: text } } as components["schemas"]["ListingUpdateRequest"],
            headers: { "X-CSRFToken": csrf },
            signal,
          }),
        ),
      );
      const next = response.ok ? readDraft(data) : null;
      if (next) {
        accept(next);
        setClaims([]);
        setAskReplace(false);
        say(DESCRIPTION_SAVED);
      } else if (response.status === 400) say(DESCRIPTION_REFUSED);
      else await failed(response);
    });

  const write = (replace: boolean) =>
    run("write", async () => {
      // The description is written from confirmed details only, and these are the ones on screen.
      const current = await confirmFields(pending);
      if (!current) return;
      const api = await getApi();
      const opened = await withCsrf((csrf) =>
        withTimeout((signal) => api.POST("/api/v1/assistant/sessions", { body: { listing_id: listing.id }, headers: { "X-CSRFToken": csrf }, signal })),
      );
      if (!opened.data) return failed(opened.response);
      const session = opened.data.id;
      const { data, error, response } = await withCsrf((csrf) =>
        withTimeout(
          (signal) =>
            api.POST("/api/v1/assistant/sessions/{session_id}/description", {
              params: { path: { session_id: session } },
              body: { base_revision: current.revision, replace },
              headers: { "X-CSRFToken": csrf },
              signal,
            }),
          TURN_TIMEOUT_MS,
        ),
      );
      if (!mounted.current) return;
      if (response.status === 400) {
        const codes = readErrorBody(error)?.fields?.description ?? [];
        if (codes.includes("manual_description")) {
          setAskReplace(true);
          say(DESCRIPTION_OWN);
        } else say(DESCRIPTION_NOTHING);
        return;
      }
      if (response.status === 401 || response.status === 409) return failed(response);
      if (response.status !== 200) return say(`${failureMessage(response.status, response.headers.get("Retry-After"))} ${WRITE_YOURSELF}`);
      setLeftOut(data?.left_out ?? []);
      const next = data?.outcome === "success" ? readDraft(data.listing) : null;
      if (!next) return say(DESCRIPTION_OUTCOMES[data?.outcome ?? ""] ?? DESCRIPTION_FAILED);
      accept(next);
      setClaims(data?.claims ?? []);
      setAskReplace(false);
      say(DESCRIPTION_WRITTEN);
    });

  if (published) {
    return (
      <section className="card space-y-4" data-testid="review-published">
        <p role="status" tabIndex={-1} ref={(node) => node?.focus()} className="m-0 font-semibold">
          Your listing is published. Everyone can see it now.
          <PublishedAllowance />
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href={`/listings/${listing.id}`} className="primary-button m-0 inline-flex items-center justify-center no-underline">
            View your listing
          </Link>
          <Link href={back} className={SECONDARY_LINK}>
            Manage it
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <p className="muted">
        Here is your listing. Add your photos and check the details; if something is not right, edit the draft or tell the assistant.
        Publishing confirms these details.
      </p>
      <p ref={status} tabIndex={-1} role="status" className={message ? "notice" : "sr-only"} data-testid="review-status">
        {message}
      </p>
      <section className="card mb-6" aria-labelledby="review-values">
        <h2 id="review-values" className="section-title mb-4">
          Your details
        </h2>
        <dl className="m-0 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((field) => {
            const value = reviewValue(listing, field, names);
            return (
              <div key={field} className="min-w-0 border-b border-line pb-3" data-testid={`review-${field}`}>
                <dt className="text-[0.8125rem] text-muted">{reviewName(field, category)}</dt>
                <dd className={`chat-text m-0 mt-0.5 font-semibold ${value === null ? "text-[#6b4a0f]" : ""}`}>{value ?? "Not added yet"}</dd>
              </div>
            );
          })}
        </dl>
      </section>
      <section className="card mb-6" aria-labelledby="review-description" aria-busy={busy === "write"}>
        <h2 id="review-description" className="section-title mb-3">
          Description
        </h2>
        <div className="field">
          <label htmlFor="review-text">Your description</label>
          <p id="review-text-hint" className="hint">
            Plain text, without phone numbers or email addresses.
          </p>
          <textarea
            id="review-text"
            rows={8}
            maxLength={5000}
            aria-describedby="review-text-hint"
            readOnly={busy !== ""}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        {saved && unconfirmed.includes("description") && !dirty && (
          <p className="mb-3 text-[0.875rem] font-medium text-[#6b4a0f]" data-testid="review-description-unconfirmed">
            Written by the assistant. Read it over before you continue.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {dirty && (
            <button type="button" className="primary-button" aria-disabled={busy ? true : undefined} onClick={() => void save()}>
              Save description
            </button>
          )}
          {ai && !dirty && (
            <button type="button" className="secondary-button" aria-disabled={busy ? true : undefined} onClick={() => withNotice(() => void write(askReplace))}>
              {askReplace ? "Replace my description" : "Write it with AI"}
            </button>
          )}
        </div>
        <p role="status" className={busy === "write" ? "mt-3 flex items-center gap-2 text-[0.875rem] text-muted" : "sr-only"}>
          {busy === "write" && <span className="spinner" aria-hidden="true" />}
          {busy === "write" ? "Writing the description…" : ""}
        </p>
        {claims.length > 0 && (
          <div className="mt-4 rounded-xl border border-line bg-bg/60 p-4" data-testid="review-claims">
            <p className="mb-1.5 font-semibold text-text">What each sentence is based on:</p>
            <ul className="list-disc space-y-1 pl-5 text-[0.9375rem] text-muted">
              {claims.map((claim, index) => (
                <li key={index} className="chat-text">
                  {claim.text} ({claim.fields.map((field) => reviewName(field, category)).join(", ")})
                </li>
              ))}
            </ul>
          </div>
        )}
        {leftOut.length > 0 && (
          <p className="mt-3 text-[0.875rem] text-muted" data-testid="review-left-out">
            Not used because they are not confirmed: {leftOut.map((field) => detailLabel(field)).join(", ")}.
          </p>
        )}
      </section>
      <ImagesSection
        listingId={listing.id}
        revision={listing.revision}
        media={listing.media}
        onListing={applyImages}
        locked={busy !== "" || publishing}
        publishError={imagesError || undefined}
        onBusyChange={setImagesBusy}
        refresh={readLatest}
        onSessionGone={sessionLost}
        onNotFound={() => say(LISTING_NOT_FOUND)}
      />
      {!listing.restricted && (
        <PublishSection
          listingId={listing.id}
          revision={revision}
          stamp={String(revision)}
          dirty={dirty}
          blocked={imagesBusy || (busy !== "" && busy !== "proceed")}
          saveRunning={() => running.current}
          onBusyChange={setPublishing}
          onSessionGone={sessionLost}
          onNotFound={() => say(LISTING_NOT_FOUND)}
          onInvalid={missing}
          onPublished={() => setPublished(true)}
          onStale={async () => {
            await reread();
            say(CHANGED_ELSEWHERE);
          }}
          onConflict={reread}
          formState="ready"
          prepare={confirmAll}
          label="Looks good, publish listing"
        />
      )}
      <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row">
        {assistant && (
          <Link href={assistant} className={SECONDARY_LINK}>
            Back to AI assistant
          </Link>
        )}
        <Link href={back} className={SECONDARY_LINK}>
          Edit draft
        </Link>
      </div>
      {notice}
    </>
  );
}
