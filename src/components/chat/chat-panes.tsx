/** The two panes every chat screen uses: the list on the left, the open conversation on the right. A phone shows one at a time. */
export function ChatPanes({
  list,
  children,
  open,
  height = "h-[calc(100dvh-8.25rem)] min-h-[34rem]",
}: {
  list: React.ReactNode;
  children: React.ReactNode;
  open: boolean;
  /** Shorter where the screen has a heading above the panes. */
  height?: string;
}) {
  return (
    <div className={`app-wide messenger-shell grid ${height} grid-cols-[minmax(0,22rem)_minmax(0,1fr)] overflow-hidden rounded-large border border-line bg-surface shadow-[0_4px_24px_rgb(23_32_27/6%)] max-[861px]:h-auto max-[861px]:min-h-[calc(100dvh-9rem)] max-[861px]:grid-cols-[minmax(0,1fr)]`}>
      <div className={`flex min-h-0 flex-col border-r border-line bg-bg/70 max-[861px]:border-r-0 ${open ? "max-[861px]:hidden" : ""}`}>{list}</div>
      <div className={`flex min-h-0 min-w-0 flex-col bg-surface ${open ? "" : "max-[861px]:hidden"}`}>{children}</div>
    </div>
  );
}
