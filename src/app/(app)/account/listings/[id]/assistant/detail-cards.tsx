"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { components } from "@/api/schema";
import { AMENITIES_CARD, NOTES_CARD, detailSteps, isCount, type DetailStep } from "@/lib/ai/detail-cards";
import { withTimeout } from "@/lib/forms/forms";
import { getApi } from "@/lib/http/api";
import { withCsrf } from "@/lib/http/csrf";
import { failureMessage, thrownMessage } from "@/lib/http/request-errors";
import { decodeAmenities, sentAmenities, withAmenity } from "@/lib/listing/amenities";
import { PRIVATE_ADDRESS_HELP, detailLabel, sentDetail } from "@/lib/listing/listing-details";
import { choiceLabel, readListing, type ListingView } from "@/lib/listing/listing-labels";
import { useRegistry, type FieldDef } from "@/lib/listing/use-registry";
import { useAmenityCatalogue } from "@/lib/reference/use-reference";

const CHIP = "secondary-button min-h-0 px-3 py-1.5 text-[0.875rem]";
const QUIET = "min-h-0 px-3 py-1.5 text-[0.875rem] text-muted underline";
const SAVE_FAILED = "That could not be saved. Try again.";
const CHECK_VALUE = "Please check this value.";

/** The answers a field can be given with one tap; empty for one that is typed. */
function taps(def: FieldDef, listing: ListingView): [string, string][] {
  if (def.type === "boolean")
    return [
      ["true", "Yes"],
      ["false", "No"],
    ];
  if (def.type === "enum") return def.valuesFor(listing.fields.purpose, listing.fields.subtype).map((code) => [code, choiceLabel(def.id, code)]);
  return isCount(def) ? ["0", "1", "2", "3", "4"].map((n) => [n, n]) : [];
}

/** The typed answer to a question that no tap covers (or "another number"), sent with Enter or its button. */
function Typed({ def, label, onSave }: { def: FieldDef; label: string; onSave: (value: string) => void }) {
  const [value, setValue] = useState("");
  const count = isCount(def);
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim()) onSave(value);
      }}
    >
      <input
        className={`rounded-full border border-border bg-surface px-3 py-1.5 text-[0.9375rem] ${count ? "w-24" : "w-full max-w-[16rem]"}`}
        type={def.type === "date" ? "date" : "text"}
        inputMode={def.type === "integer" ? "numeric" : def.type === "money" || def.type === "decimal" ? "decimal" : undefined}
        maxLength={def.maxLength ?? undefined}
        placeholder={count ? "Other" : def.type === "money" ? (def.currency ?? "PKR") : undefined}
        aria-label={count ? `${label}: another number` : label}
        autoComplete="off"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <button type="submit" className={count ? CHIP : "primary-button m-0"}>
        Save
      </button>
    </form>
  );
}

/**
 * The optional details, asked one at a time in the chat: tap an answer and it is saved to the Draft at once and the next question
 * shows. Nothing here uses the AI: it is the manual form's own fields and saving, a question at a time. Every question can be
 * skipped, a whole topic too, the last answer can be undone, and the Seller can stop at any point.
 */
export function DetailCards({
  listingId,
  signInPath,
  version,
  className,
  onSaved,
  onFinish,
}: {
  listingId: string;
  signInPath: string;
  /** Moves when something else (a message, the side panel) may have changed the Draft. */
  version: number;
  className: string;
  onSaved: () => Promise<void>;
  onFinish: () => void;
}) {
  const { registry } = useRegistry(signInPath);
  const catalogue = useAmenityCatalogue(true);
  const [listing, setListing] = useState<ListingView | null>(null);
  const [passed, setPassed] = useState<string[]>([]);
  const [last, setLast] = useState<{ key: string; text: string } | null>(null); // the answer that can be undone
  const [picking, setPicking] = useState<string | null>(null); // amenities being ticked, not saved yet
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const question = useRef<HTMLParagraphElement>(null);

  const load = useCallback(async (): Promise<ListingView | null> => {
    try {
      const api = await getApi();
      const { data, response } = await withTimeout((signal) =>
        api.GET("/api/v1/listings/{listing_id}", { params: { path: { listing_id: listingId } }, cache: "no-store", signal }),
      );
      return response.ok ? readListing(data) : null;
    } catch {
      return null;
    }
  }, [listingId]);

  useEffect(() => {
    let current = true;
    void load().then((found) => {
      if (current && found) setListing(found);
    });
    return () => {
      current = false;
    };
  }, [load, version]);

  if (!listing || !registry || listing.status !== "draft") return null;

  const left = detailSteps(registry, listing).filter((item) => !passed.includes(item.key));
  const step: DetailStep | undefined = left[0];
  const options = step?.def ? taps(step.def, listing) : [];
  const amenities = picking ?? listing.details.amenities ?? "";
  const picked = decodeAmenities(amenities);

  function move(keys: string[]) {
    setPassed((now) => [...now, ...keys]);
    setPicking(null);
    setProblem("");
    question.current?.focus();
  }

  /** Writes to the Draft as the Seller's own answer; false when nothing was saved. */
  async function write(fields: (latest: ListingView) => Record<string, unknown>): Promise<boolean> {
    if (busy.current) return false;
    busy.current = true;
    setSaving(true);
    setProblem("");
    try {
      // Read first: the chat or the side panel may have changed the Draft since this question was shown.
      const latest = await load();
      if (!latest || latest.revision === null) {
        setProblem(SAVE_FAILED);
        return false;
      }
      const api = await getApi();
      const { response } = await withCsrf((csrf) =>
        withTimeout((signal) =>
          api.PATCH("/api/v1/listings/{listing_id}", {
            params: { path: { listing_id: listingId } },
            body: { base_revision: latest.revision, fields: fields(latest) } as components["schemas"]["ListingUpdateRequest"],
            headers: { "X-CSRFToken": csrf },
            signal,
          }),
        ),
      );
      if (!response.ok) {
        setProblem(response.status === 400 ? CHECK_VALUE : response.status === 409 ? SAVE_FAILED : failureMessage(response.status, response.headers.get("Retry-After")));
        return false;
      }
      const fresh = await load();
      if (fresh) setListing(fresh);
      return true;
    } catch (error) {
      setProblem(thrownMessage(error));
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  async function answer(current: DetailStep, def: FieldDef, value: string) {
    if (!(await write(() => ({ [def.id]: sentDetail(def, value) })))) return;
    const shown = taps(def, listing as ListingView).find(([code]) => code === value)?.[1] ?? value;
    setLast({ key: def.id, text: `${detailLabel(def.id, (listing as ListingView).fields.category)}: ${shown}` });
    move([current.key]);
    await onSaved();
  }

  async function saveAmenities(current: DetailStep) {
    if (picking === null) return move([current.key]);
    if (!(await write(() => ({ amenities: sentAmenities(picking) })))) return;
    setLast(null);
    move([current.key]);
    await onSaved();
  }

  async function saveNote(current: DetailStep) {
    if (!note.trim()) return move([current.key]);
    if (!(await write((latest) => ({ description: [latest.fields.description, note.trim()].filter(Boolean).join("\n\n") })))) return;
    setLast(null);
    setNote("");
    move([current.key]);
    await onSaved();
  }

  async function undo(key: string) {
    if (!(await write(() => ({ [key]: null })))) return;
    setPassed((now) => now.filter((item) => item !== key));
    setLast(null);
    await onSaved();
  }

  const sameTopic = step ? left.filter((item) => item.topic === step.topic) : [];
  return (
    <div className={`mt-4 grid gap-3 ${className}`} data-testid="detail-cards">
      {last && (
        <p className="flex flex-wrap items-center gap-2 text-[0.875rem] text-muted" data-testid="detail-saved">
          <span className="text-accent">✓ {last.text}</span>
          <button type="button" className="text-link font-semibold" onClick={() => void undo(last.key)}>
            Undo
          </button>
        </p>
      )}
      {step && (
        <p className="text-[0.8125rem] font-medium text-accent">
          {step.topic} · {left.length} {left.length === 1 ? "question" : "questions"} left. You can skip any
        </p>
      )}
      <p ref={question} tabIndex={-1} className="chat-text font-serif text-[1.125rem] font-semibold" aria-live="polite">
        {step ? step.question : "That is everything I can ask. Well done."}
      </p>
      {step?.def && (step.def.section === "location" || step.def.description) && (
        <p className="text-[0.8125rem] text-muted">
          {step.def.section === "location" && step.def.visibility !== "public" ? PRIVATE_ADDRESS_HELP : (step.def.description ?? "Shown on your listing.")}
        </p>
      )}
      {step?.def && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={step.question} aria-busy={saving}>
          {options.map(([code, text]) => (
            <button key={code} type="button" className={CHIP} onClick={() => void answer(step, step.def as FieldDef, code)}>
              {text}
            </button>
          ))}
          {(options.length === 0 || isCount(step.def)) && <Typed key={step.key} def={step.def} label={step.question} onSave={(value) => void answer(step, step.def as FieldDef, value)} />}
        </div>
      )}
      {step?.key === AMENITIES_CARD && (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Features and surroundings">
            {catalogue.items.map((item) => (
              <button key={item.code} type="button" aria-pressed={picked[item.code] === "present"} className={CHIP} onClick={() => setPicking(withAmenity(amenities, item.code, picked[item.code] === "present" ? "" : "present"))}>
                {picked[item.code] === "present" ? "✓ " : ""}
                {item.label}
              </button>
            ))}
          </div>
          <p>
            <button type="button" className="primary-button m-0" onClick={() => void saveAmenities(step)}>
              Save and next
            </button>
          </p>
        </>
      )}
      {step?.key === NOTES_CARD && (
        <>
          <textarea className="rounded-2xl border border-border bg-surface px-3 py-2 text-[0.9375rem]" rows={3} maxLength={1000} aria-label={step.question} value={note} onChange={(event) => setNote(event.target.value)} />
          <p className="text-[0.8125rem] text-muted">It is added to your description.</p>
          <p>
            <button type="button" className="primary-button m-0" onClick={() => void saveNote(step)}>
              Add it
            </button>
          </p>
        </>
      )}
      {problem && (
        <p role="alert" className="text-[0.875rem] font-semibold text-error">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {step ? (
          <>
            <button type="button" className={QUIET} onClick={() => move([step.key])}>
              Skip
            </button>
            {sameTopic.length > 1 && (
              <button type="button" className={QUIET} onClick={() => move(sameTopic.map((item) => item.key))}>
                Skip this topic
              </button>
            )}
            <button type="button" className={QUIET} onClick={onFinish}>
              I’m done
            </button>
          </>
        ) : (
          <button type="button" className="primary-button m-0" onClick={onFinish}>
            Continue
          </button>
        )}
      </div>
    </div>
  );
}
