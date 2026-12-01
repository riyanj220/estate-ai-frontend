"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChatPanes } from "@/components/chat/chat-panes";
import { SupportRow } from "@/components/support/support-row";
import { SupportThread } from "@/components/support/support-thread";
import { useLiveEvents } from "@/lib/messaging/live";
import { Field } from "@/components/ui/form-field";
import { formatResetDate as formatDate } from "@/lib/account/publication-allowance";
import { SUPPORT_CATEGORIES, SUPPORT_SEEN, fetchSupportRequests, sendSupportRequest, type SupportCategory, type SupportRequest } from "@/lib/support/support";
import { useFormFeedback } from "@/lib/forms/use-form-feedback";
import { ProfileLoadState, useResourceLoad, type ProfileFetch } from "@/lib/account/use-profile-load";

const HEADING_ID = "support-title";
const SIGN_IN_PATH = `/sign-in?next=${encodeURIComponent("/account/support")}`;
const STATUS = { open: "Open", closed: "Closed" } as const;
const MIN = 10;
const MAX = 2000;
const PROBLEMS: Record<string, string> = {
  required: "Enter your message.",
  too_short: `Write at least ${MIN} characters.`,
  too_long: `Use at most ${MAX} characters.`,
};

async function load(): Promise<ProfileFetch<SupportRequest[]>> {
  const result = await fetchSupportRequests();
  if (result.kind === "ok") return { kind: "ready", profile: result.requests };
  if (result.kind === "gone") return "gone";
  return result.kind === "forbidden" ? { kind: "forbidden" } : { kind: "error", message: result.message };
}

/** The form to write to the platform team and the requests sent before (Story 10.9). Suspended accounts may use it. */
export function SupportClient() {
  const { load: state, read, retry, sessionGone } = useResourceLoad<SupportRequest[]>(load, HEADING_ID, { signInPath: SIGN_IN_PATH });
  const { announcement, announce, resetAnnouncement, notice, setNotice, showNotice, noticeRef } = useFormFeedback();
  const [category, setCategory] = useState<SupportCategory>("account");
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [working, setWorking] = useState(false);
  const running = useRef(false);
  const [sent, setSent] = useState<SupportRequest[]>([]);
  const [selected, setSelected] = useState<string | null>(null); // null: writing a new request

  const reread = useCallback(() => void read(true), [read]);
  useEffect(() => {
    window.addEventListener(SUPPORT_SEEN, reread);
    return () => window.removeEventListener(SUPPORT_SEEN, reread);
  }, [reread]);
  useLiveEvents(
    state.kind === "ready",
    (event) => {
      if (event.type === "support.updated") reread();
    },
    reread,
  );

  if (state.kind === "forbidden") {
    return <p className="card">Support requests are available for individual and agency accounts.</p>;
  }
  if (state.kind !== "ready") {
    return (
      <>
        <h1 className="page-title">Support</h1>
        <ProfileLoadState load={state} onRetry={retry} noun="support requests" />
      </>
    );
  }
  const requests = [...sent.filter((row) => !state.profile.some((known) => known.id === row.id)), ...state.profile];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (running.current) return;
    const text = message.trim();
    const local = !text ? "required" : text.length < MIN ? "too_short" : "";
    setProblem(local ? PROBLEMS[local] : "");
    if (local) return document.getElementById("support-message")?.focus();
    running.current = true;
    setWorking(true);
    resetAnnouncement();
    setNotice("");
    const result = await sendSupportRequest(category, text);
    running.current = false;
    setWorking(false);
    if (result.kind === "ok") {
      setSent((rows) => [result.request, ...rows]);
      setSelected(result.request.id);
      setMessage("");
      announce("Your request was recorded.");
      return;
    }
    if (result.kind === "gone") return sessionGone();
    if (result.kind === "invalid") return setProblem(PROBLEMS[result.code] ?? "Enter a valid message.");
    showNotice(result.kind === "failed" ? result.message : "This request could not be submitted.");
  }

  const current = requests.find((row) => row.id === selected) ?? null;
  const composing = current === null;
  const setComposing = () => setSelected(null);

  const list = (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-4">
        <h2 id={HEADING_ID} tabIndex={-1} className="font-serif text-[1.375rem] leading-tight font-semibold">
          Your requests
        </h2>
        {!composing && (
          <button type="button" className="secondary-button min-h-10 text-[0.875rem]" onClick={setComposing}>
            New request
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {requests.length === 0 && <p className="m-2 rounded-2xl border border-line bg-surface p-6 text-center text-muted">No requests.</p>}
        {requests.length > 0 && (
          <ul className="grid list-none gap-1 p-0" aria-label="Your support requests">
            {requests.map((row) => (
              <SupportRow
                key={row.id}
                initial={SUPPORT_CATEGORIES[row.category].slice(0, 1)}
                title={`${SUPPORT_CATEGORIES[row.category]} · ${STATUS[row.status]}`}
                detail={`Sent ${formatDate(row.submitted_at)} · ${row.message}`}
                unread={row.unread_count}
                selected={row.id === selected}
                onOpen={() => {
                  resetAnnouncement();
                  setSelected(row.id);
                }}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  );

  return (
    <>
      <p role="status" aria-live="polite" className={announcement && !notice ? "app-wide mb-4 rounded-xl bg-accent-soft p-4 font-semibold text-accent" : "sr-only"} data-testid="support-announcement">
        {announcement}
      </p>
      {notice && (
        <p ref={noticeRef} tabIndex={-1} className="state-note app-wide" data-testid="support-notice">
          {notice}
        </p>
      )}
      {/* The page's heading for a screen reader: on a phone the list beside the open chat is not shown. */}
      <h1 className="sr-only">Support</h1>
      <ChatPanes list={list} open={current !== null || requests.length === 0}>
        {current ? (
          <SupportThread
            key={current.id}
            side="me"
            id={current.id}
            title={SUPPORT_CATEGORIES[current.category]}
            subtitle={`${STATUS[current.status]} · Sent ${formatDate(current.submitted_at)}`}
            other="Support"
            closed={current.status === "closed"}
            actions={
              <button type="button" className="text-link min-h-11 cursor-pointer text-[0.875rem]" onClick={setComposing}>
                All requests
              </button>
            }
            onSessionGone={sessionGone}
            onChanged={reread}
          />
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto p-6">
            <form className="mx-auto max-w-xl" noValidate onSubmit={submit} aria-label="Contact support">
              <h2 className="section-title mb-2">Contact support</h2>
              <p className="muted">Ask for help or contest a decision. You can send up to 5 requests a day.</p>
              <Field name="support-category" label="Topic">
                {(props) => (
                  <select {...props} value={category} onChange={(event) => setCategory(event.target.value as SupportCategory)}>
                    {Object.entries(SUPPORT_CATEGORIES).map(([value, text]) => (
                      <option key={value} value={value}>
                        {text}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field name="support-message" label="Message" hint={`${MIN} to ${MAX} characters.`} errors={problem ? [problem] : undefined}>
                {(props) => <textarea {...props} rows={6} maxLength={MAX} value={message} onChange={(event) => setMessage(event.target.value)} />}
              </Field>
              <button type="submit" className="primary-button min-h-12 px-8" aria-disabled={working || undefined}>
                {working ? "Sending…" : "Send message"}
              </button>
            </form>
          </div>
        )}
      </ChatPanes>
    </>
  );
}
