"use client";

import Link from "next/link";
import { useState } from "react";
import { AMENITIES_PREFIX, CLOSING, DONE_MESSAGE, SKIP_MESSAGE, STAND_OUT_INTRO, type AssistantNextStep } from "@/lib/ai/assistant";
import { ChatPhotos } from "./chat-photos";

const CHIP = "secondary-button min-h-0 px-3 py-1.5 text-[0.875rem]";
const QUIET = "min-h-0 px-3 py-1.5 text-[0.875rem] text-muted underline";

/** Several answers at once (the amenities): toggle what applies, then add them with one message. */
function PickSeveral({ choices, onSend }: { choices: string[]; onSend: (message: string) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (choice: string) => setPicked((now) => (now.includes(choice) ? now.filter((item) => item !== choice) : [...now, choice]));
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose all that apply">
        {choices.map((choice) => (
          <button key={choice} type="button" aria-pressed={picked.includes(choice)} className={CHIP} onClick={() => toggle(choice)}>
            {picked.includes(choice) ? "✓ " : ""}
            {choice}
          </button>
        ))}
      </div>
      {picked.length > 0 && (
        <p>
          <button type="button" className="primary-button m-0" onClick={() => onSend(`${AMENITIES_PREFIX}${picked.join(", ")}`)}>
            Add {picked.length === 1 ? "this one" : `these ${picked.length}`}
          </button>
        </p>
      )}
    </div>
  );
}

/** What the assistant asks next, as its newest bubble in the chat, with the ways to answer it. */
export function NextQuestion({
  step,
  className,
  first,
  manual,
  listingId,
  onSend,
  onPhotos,
}: {
  step: AssistantNextStep;
  className: string;
  first: boolean;
  manual: string;
  listingId: string;
  onSend: (message: string) => void;
  onPhotos: () => Promise<void>;
}) {
  return (
    <div className={`mt-4 grid gap-2 ${className}`} data-testid="chat-next" aria-live="polite">
      {step.kind === "review" ? (
        <>
          <p className="font-serif text-[1.125rem] font-semibold text-accent">{CLOSING.heading}</p>
          <p className="chat-text">{CLOSING.text}</p>
          <p className="chat-text text-[0.9375rem] text-muted">{step.question}</p>
          <p>
            <Link href={`${manual}/review`} className="primary-button inline-flex items-center no-underline">
              Review your listing
            </Link>
          </p>
        </>
      ) : (
        <>
          {first && step.kind === "required" && <p className="text-[0.875rem] text-muted">Or, if you would rather go step by step:</p>}
          {step.kind === "enrich" && <p className="text-[0.875rem] font-medium text-accent">{STAND_OUT_INTRO}</p>}
          <p className="chat-text" dir="auto">
            {step.question}
          </p>
          {step.hint && (
            <p className="chat-text text-[0.875rem] text-muted" dir="auto" data-testid="chat-hint">
              {step.hint}
            </p>
          )}
          {step.kind === "photos" && <ChatPhotos listingId={listingId} onUploaded={onPhotos} />}
          {/* keyed by the question, so a new one starts with nothing picked */}
          {step.multi && <PickSeveral key={step.fields_asked.join()} choices={step.choices} onSend={onSend} />}
          <div className="mt-1 flex flex-wrap items-center gap-2" data-testid="chat-choices">
            {step.suggestion && (
              <button type="button" className={CHIP} onClick={() => onSend(`Title: ${step.suggestion}`)}>
                Use “{step.suggestion}”
              </button>
            )}
            {!step.multi &&
              step.choices.map((choice) => (
                <button key={choice} type="button" className={CHIP} onClick={() => onSend(choice)}>
                  {choice}
                </button>
              ))}
            {step.skippable && (
              <button type="button" className={QUIET} onClick={() => onSend(SKIP_MESSAGE)}>
                Skip for now
              </button>
            )}
            {step.kind === "enrich" && (
              <button type="button" className={QUIET} onClick={() => onSend(DONE_MESSAGE)}>
                I’m done
              </button>
            )}
          </div>
          {step.in_form && (
            <p>
              <Link href={manual} className="text-link font-semibold">
                Open the form
              </Link>
            </p>
          )}
        </>
      )}
    </div>
  );
}
