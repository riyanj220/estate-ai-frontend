"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MessageForm } from "@/components/messaging/message-form";
import { ReportConversation } from "@/components/messaging/report-conversation";
import { ThreadMessages } from "@/components/messaging/thread-messages";
import { useLiveEvents } from "@/lib/messaging/live";
import {
  INBOX_PATH,
  READ_ONLY_NOTES,
  TYPING_EVERY_MS,
  TYPING_SHOWN_MS,
  conversationPath,
  deleteChat,
  deleteMessage,
  fetchThread,
  listingHeading,
  markRead,
  mergeMessages,
  resumeSeq,
  sendReply,
  signalTyping,
  type Message,
  type Thread,
} from "@/lib/messaging/messaging";
import { BROWSE_PATH } from "@/lib/listing/public-listings";
import { ProfileLoadState, useResourceLoad, type ProfileFetch } from "@/lib/account/use-profile-load";

const HEADING_ID = "conversation-title";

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
  const router = useRouter();
  const [typing, setTyping] = useState(false);
  const typingTimer = useRef<number | undefined>(undefined);
  const typedAt = useRef(0);
  const [leaving, setLeaving] = useState<"no" | "asking" | "deleting">("no");
  useEffect(() => () => window.clearTimeout(typingTimer.current), []);

  function showTyping(on: boolean) {
    window.clearTimeout(typingTimer.current);
    setTyping(on);
    if (on) typingTimer.current = window.setTimeout(() => setTyping(false), TYPING_SHOWN_MS);
  }

  /** At most one "typing" every few seconds, however fast the keys go. */
  function onType() {
    const now = Date.now();
    if (now - typedAt.current < TYPING_EVERY_MS) return;
    typedAt.current = now;
    void signalTyping(id);
  }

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
      if (event.type === "ready") return catchUp();
      if (event.type === "support.updated" || event.conversation_id !== id) return;
      if (event.type === "conversation.typing") return showTyping(true);
      if (event.type === "message.deleted") return showDeleted(event.message_id);
      showTyping(false); // what was being typed has arrived (or one's own was sent)
      catchUp();
    },
    catchUp, // the read answers 401 if the session really is gone
  );

  function showDeleted(messageId: string) {
    const found = held.current.find((message) => message.id === messageId);
    if (!found || !thread) return;
    const gone = { ...found, body: "", deleted: true };
    held.current = mergeMessages(held.current, [gone]);
    const { conversation: head } = thread;
    setLatest((shown) => ({ conversation: shown?.conversation ?? head, messages: mergeMessages(shown?.messages ?? [], [gone]) }));
  }

  async function removeMessage(message: Message) {
    const result = await deleteMessage(id, message.id);
    if (result.kind === "gone") return sessionGone();
    if (result.kind === "failed") return setNotice(result.message);
    showDeleted(message.id);
    setNotice("Message deleted.");
  }

  async function removeChat() {
    setLeaving("deleting");
    const result = await deleteChat(id);
    if (result.kind === "gone") return sessionGone();
    if (result.kind === "failed") {
      setLeaving("no");
      return setNotice(result.message);
    }
    router.push(INBOX_PATH);
  }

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
  }, [count, typing]);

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
          {thread && leaving === "no" && (
            <button type="button" className="secondary-button min-h-9 px-3.5 py-1 text-[0.8125rem]" onClick={() => setLeaving("asking")}>
              Delete chat
            </button>
          )}
          <Link href={INBOX_PATH} className="text-link inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 font-medium hover:bg-accent-soft">
            <span aria-hidden="true" className="min-[862px]:hidden">←</span>
            All messages
          </Link>
        </div>
      </header>
      {leaving !== "no" && (
        <div className="flex flex-wrap items-center gap-3 border-b border-line bg-sand px-5 py-3 text-[0.875rem]" data-testid="delete-chat-confirm">
          <p className="mr-auto">Delete this chat for you? {who} keeps their copy.</p>
          <button type="button" className="primary-button m-0 min-h-9 px-3.5 py-1 text-[0.8125rem]" aria-disabled={leaving === "deleting" ? true : undefined} onClick={() => leaving === "asking" && void removeChat()}>
            {leaving === "deleting" ? "Deleting…" : "Yes, delete chat"}
          </button>
          <button type="button" className="secondary-button min-h-9 px-3.5 py-1 text-[0.8125rem]" onClick={() => setLeaving("no")}>
            Cancel
          </button>
        </div>
      )}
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
            <ThreadMessages messages={thread.messages} who={who} typing={typing} onDelete={removeMessage} />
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
              <MessageForm label="Reply" send={send} onType={onType} chat />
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
