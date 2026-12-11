"use client";

import { useState } from "react";
import { Bubble } from "@/components/chat/bubble";
import { TypingDots } from "@/components/chat/typing-dots";
import { DELETED_TEXT, type Message } from "@/lib/messaging/messaging";

const sentAt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
const SMALL = "min-h-6 cursor-pointer font-semibold underline";

/** The Messages of one thread, the "is typing" line under them, and deleting one's own (asked for twice). */
export function ThreadMessages({
  messages,
  who,
  typing,
  onDelete,
}: {
  messages: Message[];
  who: string;
  typing: boolean;
  onDelete: (message: Message) => Promise<void>;
}) {
  const [asking, setAsking] = useState<string | null>(null);
  return (
    <>
      <ol className="grid list-none gap-3.5 p-0" data-testid="messages">
        {messages.map((message) => (
          <Bubble
            key={message.id}
            mine={message.mine}
            meta={
              <>
                {message.mine ? "You" : who} · <time dateTime={message.created_at}>{sentAt.format(new Date(message.created_at))}</time>
                {message.mine && !message.deleted && asking !== message.id && (
                  <>
                    {" · "}
                    <button type="button" className={SMALL} aria-label={`Delete message: ${message.body.slice(0, 40)}`} onClick={() => setAsking(message.id)}>
                      Delete
                    </button>
                  </>
                )}
                {asking === message.id && (
                  <>
                    {" · Delete for everyone? "}
                    <button
                      type="button"
                      className={`${SMALL} text-error`}
                      onClick={() => {
                        setAsking(null);
                        void onDelete(message);
                      }}
                    >
                      Yes, delete
                    </button>{" "}
                    <button type="button" className={SMALL} onClick={() => setAsking(null)}>
                      Cancel
                    </button>
                  </>
                )}
              </>
            }
          >
            {message.deleted ? <em className="opacity-80">{DELETED_TEXT}</em> : message.body}
          </Bubble>
        ))}
      </ol>
      <p role="status" className={typing ? "mt-3 flex items-center gap-2 text-[0.8125rem] text-muted" : "sr-only"} data-testid="typing">
        {typing && <TypingDots />}
        {typing ? `${who} is typing…` : ""}
      </p>
    </>
  );
}
