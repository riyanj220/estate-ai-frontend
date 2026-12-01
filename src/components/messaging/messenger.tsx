"use client";

import { usePathname } from "next/navigation";
import { ConversationList } from "@/components/messaging/conversation-list";
import { INBOX_PATH } from "@/lib/messaging/messaging";

/** The two panes of Messages: every conversation on the left, the open one on the right. A phone shows one at a time. */
export function Messenger({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const index = pathname === INBOX_PATH;
  return (
    <div className="app-wide messenger-shell grid h-[calc(100dvh-8.25rem)] min-h-[34rem] grid-cols-[minmax(0,22rem)_minmax(0,1fr)] overflow-hidden rounded-large border border-line bg-surface shadow-[0_4px_24px_rgb(23_32_27/6%)] max-[861px]:h-auto max-[861px]:min-h-[calc(100dvh-9rem)] max-[861px]:grid-cols-[minmax(0,1fr)]">
      <div className={`flex min-h-0 flex-col border-r border-line bg-bg/70 max-[861px]:border-r-0 ${index ? "" : "max-[861px]:hidden"}`}>
        <ConversationList />
      </div>
      <div className={`flex min-h-0 min-w-0 flex-col bg-surface ${index ? "max-[861px]:hidden" : ""}`}>{children}</div>
    </div>
  );
}
