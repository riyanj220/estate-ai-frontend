"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bubble } from "@/components/chat/bubble";
import { MessageForm } from "@/components/messaging/message-form";
import { ReportConversation } from "@/components/messaging/report-conversation";
import { useLiveEvents } from "@/lib/messaging/live";
import { INBOX_PATH, READ_ONLY_NOTES, conversationPath, fetchThread, listingHeading, markRead, mergeMessages, resumeSeq, sendReply, type Message, type Thread } from "@/lib/messaging/messaging";
import { BROWSE_PATH } from "@/lib/listing/public-listings";
import { ProfileLoadState, useResourceLoad, type ProfileFetch } from "@/lib/account/use-profile-load";

const HEADING_ID = "conversation-title";
const sentAt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });

async function load(id: string): Promise<ProfileFetch<Thread>> {
  const result = await fetchThread(id);
  if (result.kind === "ok") return { kind: "ready", profile: result.thread };
  if (result.kind === "missing") return { kind: "forbidden" };
  return result.kind === "gone" ? "gone" : { kind: "error", message: result.message };
}

/**
 * One Conversation (Stories 7.1 and 7.3), read on the client behind the server guard. New Messages arrive live; the button that
 * checks for them stays for when the live connection is down.
 */
export function ConversationClient({ id }: { id: string }) {
  const { load: state, retry, sessionGone } = useResourceLoad<Thread>(() => load(id), HEADING_ID, {
    signInPath: `/sign-in?next=${encodeURIComponent(conversationPath(id))}`,
    refreshOnFocus: false,
  });
  const [latest, setLatest] = useState<Thread | null>(null);
  const [notice, setNotice] = useState("");

  const first = state.kind === "ready" ? state.profile : null;
  const thread = first && {
    conversation: latest?.conversation ?? first.conversation,
    messages: mergeMessages(first.messages, latest?.messages ?? []),
  };

  const held = useRef<Message[]>([]);
  useEffect(() => {
    held.current = thread?.messages ?? [];
  });
  // Opening the thread reads it (Story 7.5): the other side's newest Message is marked once it is on a visible page.
  const incoming = thread?.messages.reduce((last, message) => (message.mine ? last : Math.max(last, message.seq)), 0) ?? 0;
  const readOnServer = thread ? thread.conversation.last_seq - thread.conversation.unread_count : 0;
  const marked = useRef(0);
  useEffect(() => {
    const mark = () => {
      if (document.visibilityState !== "visible" || incoming <= Math.max(readOnServer, marked.current)) return;
      const before = marked.current;
      marked.current = incoming;
      void markRead(id, incoming).then((saved) => {
        if (!saved) marked.current = before; // tried again on the next change or return to the tab
      });
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    window.addEventListener("focus", mark);
    return () => {
      document.removeEventListener("visibilitychange", mark);
      window.removeEventListener("focus", mark);
    };
  }, [id, incoming, readOnServer]);

  // Live reads run one after another, so each starts from what the one before it brought.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const catchUp = () => {
    queue.current = queue.current.then(() => update(true, true)).catch(() => undefined);
  };
  const live = useLiveEvents(
    Boolean(thread),
    (event) => {
      if (event.type === "ready" || (event.type === "message.created" && event.conversation_id === id)) catchUp();
    },
    catchUp, // the read answers 401 if the session really is gone
  );

  /** Fetches what came after the newest Message on screen, and the header as it reads now. */
  async function update(quiet = false, announce = false): Promise<void> {
    if (!thread) return;
    const result = await fetchThread(id, resumeSeq(held.current));
    if (result.kind === "gone") return sessionGone();
    if (result.kind !== "ok") {
      if (!quiet) setNotice("We could not check for new messages. Try again.");
      return;
    }
    const { conversation, messages } = result.thread;
    const known = new Set(held.current.map((message) => message.seq));
    const arrived = messages.filter((message) => !known.has(message.seq));
    held.current = mergeMessages(held.current, messages);
    setLatest((shown) => ({ conversation, messages: mergeMessages(shown?.messages ?? [], messages) }));
    if (announce && arrived.some((message) => !message.mine)) setNotice("New message.");
    if (!quiet) setNotice(messages.length ? "New messages shown." : "No new messages.");
  }

  async function send(body: string, key: string): Promise<string> {
    setNotice("");
    const result = await sendReply(id, body, key);
    if (result.kind === "gone") {
      await sessionGone();
      return "";
    }
    if (result.kind === "failed") {
      await update(true); // the thread may have become read-only
      return result.message;
    }
    // The saved Message first; then whatever the other side wrote before it.
    await update(true);
    setLatest((shown) => shown && { ...shown, messages: mergeMessages(shown.messages, [result.message]) });
    setNotice("Message sent.");
    return "";
  }

  // The newest message stays in view.
  const scroller = useRef<HTMLDivElement>(null);
  const count = thread?.messages.length ?? 0;
  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [count]);

  const conversation = thread?.conversation;
  const who = conversation?.counterpart_name ?? "Deleted user";
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-surface px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="hidden size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft font-serif text-[1rem] font-semibold text-accent uppercase sm:flex">
            {who.slice(0, 1)}
          </span>
          <div className="min-w-0">
            <h1 id={HEADING_ID} tabIndex={-1} className="truncate font-serif text-[1.1875rem] leading-snug font-semibold">
              {conversation ? listingHeading(conversation) : "Conversation"}
            </h1>
            {conversation && (
              <p className="truncate text-[0.8125rem] text-muted" data-testid="conversation-with">
                Conversation with {who}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-[0.875rem]">
          {conversation && conversation.listing.availability === "available" && (
            <Link href={`${BROWSE_PATH}/${conversation.listing_id}`} className="secondary-button min-h-9 px-3.5 py-1 text-[0.8125rem] no-underline">
              View listing
            </Link>
          )}
          <Link href={INBOX_PATH} className="text-link inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 font-medium hover:bg-accent-soft">
            <span aria-hidden="true" className="min-[862px]:hidden">←</span>
            All messages
          </Link>
        </div>
      </header>
      {state.kind === "forbidden" && (
        <div className="p-6" data-testid="conversation-missing">
          <p className="font-medium text-text">Conversation not found.</p>
          <p className="mt-2">
            <Link href={BROWSE_PATH} className="text-link font-semibold">
              Back to browse
            </Link>
          </p>
        </div>
      )}
      {state.kind !== "ready" && state.kind !== "forbidden" && (
        <div className="p-5">
          <ProfileLoadState load={state} onRetry={retry} noun="conversation" determiner="the" />
        </div>
      )}
      {thread && conversation && (
        <section className="flex min-h-0 flex-1 flex-col" aria-label="Messages">
          <div ref={scroller} tabIndex={0} role="group" aria-label="Message history" className="min-h-48 flex-1 overflow-y-auto bg-bg/60 px-5 py-5">
            <ol className="grid list-none gap-3.5 p-0" data-testid="messages">
              {thread.messages.map((message) => (
                <Bubble
                  key={message.id}
                  mine={message.mine}
                  meta={
                    <>
                      {message.mine ? "You" : who} · <time dateTime={message.created_at}>{sentAt.format(new Date(message.created_at))}</time>
                    </>
                  }
                >
                  {message.body}
                </Bubble>
              ))}
            </ol>
          </div>
          <div className="border-t border-line bg-surface px-5 py-3.5">
            {live === "off" && (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[0.8125rem] text-muted">
                <p className="flex items-center gap-2" data-testid="live-status">
                  <span aria-hidden="true" className="size-2 rounded-full bg-border" />
                  Live updates are paused. Check for new messages below.
                </p>
                <button type="button" className="text-link min-h-9 cursor-pointer font-semibold" onClick={() => void update()}>
                  Check for new messages
                </button>
              </div>
            )}
            <p role="status" className={notice ? "mb-2 rounded-lg bg-accent-soft px-3 py-1.5 text-[0.8125rem] font-medium text-accent" : "sr-only"} data-testid="conversation-status">
              {notice}
            </p>
            {conversation.read_only_reason ? (
              <p className="state-note rounded-xl bg-sand px-4 py-3 text-[0.875rem] text-muted" data-testid="conversation-read-only">
                {READ_ONLY_NOTES[conversation.read_only_reason]}
              </p>
            ) : (
              <MessageForm label="Reply" send={send} chat />
            )}
            <div className="mt-2 border-t border-line/70 pt-2">
              <ReportConversation conversationId={id} messages={thread.messages} who={who} gone={sessionGone} />
            </div>
          </div>
        </section>
      )}
    </>
  );
}
