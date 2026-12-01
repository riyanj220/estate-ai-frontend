/** One support request in a list, drawn like a conversation of Messages. */
export function SupportRow({
  initial,
  title,
  detail,
  unread,
  selected,
  onOpen,
  label,
}: {
  initial: string;
  title: string;
  detail: string;
  unread: number;
  selected: boolean;
  onOpen: () => void;
  /** The button's name, when the title alone does not tell two rows apart. */
  label?: string;
}) {
  return (
    <li
      data-testid="support-row"
      className={`relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-3 py-3 transition-colors ${selected ? "bg-accent text-white shadow-xs" : "hover:bg-surface"}`}
    >
      <span
        aria-hidden="true"
        className={`flex size-10 items-center justify-center rounded-full font-serif text-[1rem] font-semibold uppercase ${selected ? "bg-white/20 text-white" : "bg-accent-soft text-accent"}`}
      >
        {initial}
      </span>
      <div className="min-w-0">
        <button type="button" aria-label={label} aria-current={selected ? "true" : undefined} onClick={onOpen} className="block max-w-full cursor-pointer truncate text-left text-[0.9375rem] leading-snug font-semibold after:absolute after:inset-0">
          {title}
        </button>
        <p className={`mt-0.5 truncate text-[0.8125rem] ${selected ? "text-white/85" : "text-muted"}`}>{detail}</p>
      </div>
      {unread > 0 && (
        <strong className={`rounded-full px-2 py-0.5 text-[0.75rem] whitespace-nowrap ${selected ? "bg-white text-accent" : "bg-accent text-white"}`}>{unread} unread</strong>
      )}
    </li>
  );
}
