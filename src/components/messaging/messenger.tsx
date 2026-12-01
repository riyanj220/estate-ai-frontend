"use client";

import { usePathname } from "next/navigation";
import { ChatPanes } from "@/components/chat/chat-panes";
import { ConversationList } from "@/components/messaging/conversation-list";
import { INBOX_PATH } from "@/lib/messaging/messaging";

/** Messages: every conversation on the left, the open one on the right. */
export function Messenger({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <ChatPanes list={<ConversationList />} open={pathname !== INBOX_PATH}>
      {children}
    </ChatPanes>
  );
}
