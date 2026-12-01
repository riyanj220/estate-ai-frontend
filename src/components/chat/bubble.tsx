/** One message in a chat: the reader's own on the right, the other side's on the left, with who and when underneath. */
export function Bubble({ mine, meta, children, testId }: { mine: boolean; meta: React.ReactNode; children: React.ReactNode; testId?: string }) {
  return (
    <li className={`flex flex-col ${mine ? "items-end" : "items-start"}`} data-testid={testId}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[0.9375rem] leading-relaxed whitespace-pre-wrap wrap-anywhere ${
          mine ? "rounded-br-sm bg-accent text-white shadow-xs" : "rounded-bl-sm border border-line bg-surface text-text shadow-xs"
        }`}
      >
        {children}
      </div>
      <p className="mt-1 px-1.5 text-[0.75rem] text-muted">{meta}</p>
    </li>
  );
}
