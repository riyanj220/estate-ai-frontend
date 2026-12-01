/** The head of a signed-in screen: what it is, one line about it, and its main actions on the right. */
export function PageHeader({
  title,
  eyebrow,
  children,
  actions,
  headingId,
}: {
  title: string;
  eyebrow?: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  headingId?: string;
}) {
  return (
    <header className="app-wide mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-line pb-5">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 id={headingId} tabIndex={headingId ? -1 : undefined} className="page-title mb-0 tracking-[-0.02em]">
          {title}
        </h1>
        {children && <div className="mt-2 text-[0.9375rem] text-muted">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}
