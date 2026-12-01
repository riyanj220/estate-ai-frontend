"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bubble } from "@/components/chat/bubble";
import { MessageForm } from "@/components/messaging/message-form";
import { useLiveEvents } from "@/lib/messaging/live";
import { fetchSupportThread, markSupportSeen, sendSupportReply, type SupportMessage, type SupportSide } from "@/lib/support/support";

const sentAt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
const ERASED = "This message was erased with the account.";

/**
 * One support request as a chat, the same for the account and for an administrator: replies arrive live, and a button to check for
 * them appears while the live connection is down. A closed request takes no more replies.
 */
export function SupportThread({
  side,
  id,
  title,
  subtitle,
  other,
  closed,
  actions,
  onSessionGone,
  onChanged,
}: {
  side: SupportSide;
  id: string;
  title: string;
  subtitle: string;
  /** What the other side is called under its messages. */
  other: string;
  closed: boolean;
  actions?: React.ReactNode;
  onSessionGone: () => unknown;
  /** The request changed on the server (a message, or it was closed): read the list again. */
  onChanged: () => void;
}) {
  const [messages, setMessages] = useState<SupportMessage[] | null>(null);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const gone = useRef(onSessionGone);
  const changed = useRef(onChanged);
  useEffect(() => {
    gone.current = onSessionGone;
    changed.current = onChanged;
  });

  const read = useCallback(async () => {
    const result = await fetchSupportThread(side, id);
    if (result.kind === "gone") return void gone.current();
    if (result.kind !== "ok") return setProblem(result.kind === "missing" ? "Request not found." : (result.message ?? "We could not load this conversation."));
    setProblem("");
    setMessages(result.messages);
  }, [side, id]);

  // Read at once, whether or not the live connection ever comes up.
  useEffect(() => {
    const first = setTimeout(() => void read(), 0);
    return () => clearTimeout(first);
  }, [read]);

  const live = useLiveEvents(
    true,
    (event) => {
      if (event.type === "ready") return void read();
      if (event.type === "support.updated" && event.request_id === id) {
        void read();
        changed.current();
      }
    },
    () => void read(), // answers 401 if the session really is gone
  );

  // Opening the thread sees it: the other side's newest message is marked once.
  const incoming = messages?.reduce((last, message) => (message.mine ? last : Math.max(last, message.seq)), 0) ?? 0;
  const marked = useRef(0);
  useEffect(() => {
    if (incoming <= marked.current || document.visibilityState !== "visible") return;
    marked.current = incoming;
    void markSupportSeen(side, id, incoming);
  }, [side, id, incoming]);

  const scroller = useRef<HTMLDivElement>(null);
  const count = messages?.length ?? 0;
  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [count]);

  async function send(body: string, key: string): Promise<string> {
    setNotice("");
    const result = await sendSupportReply(side, id, body, key);
    if (result.kind === "gone") {
      await gone.current();
      return "";
    }
    if (result.kind === "failed") {
      changed.current();
      return result.message;
    }
    await read();
    changed.current();
    setNotice("Message sent.");
    return "";
  }

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-3">
        <div className="min-w-0">
          <h2 className="truncate font-serif text-[1.25rem] font-semibold">{title}</h2>
          <p className="text-[0.8125rem] text-muted">{subtitle}</p>
        </div>
        {actions}
      </header>
      <div ref={scroller} tabIndex={0} role="group" aria-label="Message history" className="min-h-40 flex-1 overflow-y-auto bg-bg/50 px-5 py-4">
        {problem && (
          <p role="alert" className="notice">
            {problem}
          </p>
        )}
        {messages === null && !problem && <p className="text-muted">Loading the conversation…</p>}
        <ol className="grid list-none gap-3 p-0" data-testid="support-messages">
          {messages?.map((message) => (
            <Bubble
              key={message.seq}
              mine={message.mine}
              meta={
                <>
                  {message.mine ? "You" : other} · <time dateTime={message.sent_at}>{sentAt.format(new Date(message.sent_at))}</time>
                </>
              }
            >
              {message.body || ERASED}
            </Bubble>
          ))}
        </ol>
      </div>
      <div className="border-t border-line px-5 py-3">
        {live === "off" && (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[0.8125rem] text-muted">
            <p className="flex items-center gap-2" data-testid="support-live">
              <span aria-hidden="true" className="size-2 rounded-full bg-border" />
              Live updates are paused. Check for new messages below.
            </p>
            <button type="button" className="text-link min-h-9 cursor-pointer font-semibold" onClick={() => void read()}>
              Check for new messages
            </button>
          </div>
        )}
        <p role="status" className={notice ? "mb-2 text-[0.8125rem] text-muted" : "sr-only"} data-testid="support-thread-status">
          {notice}
        </p>
        {closed ? (
          <p className="rounded-xl bg-sand px-4 py-3 text-[0.875rem]" data-testid="support-closed">
            This request is closed. Send a new request if you still need help.
          </p>
        ) : (
          <MessageForm label="Reply" send={send} chat />
        )}
      </div>
    </>
  );
}
