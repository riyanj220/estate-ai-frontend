import Link from "next/link";

const COLUMNS = [
  {
    title: "Explore",
    links: [
      { href: "/listings?purpose=sale", label: "Properties for sale" },
      { href: "/listings?purpose=rent", label: "Properties for rent" },
    ],
  },
  {
    title: "Good to know",
    links: [
      { href: "/about-estimates", label: "How price estimates work" },
      { href: "/register/agency", label: "Agency sign-up" },
    ],
  },
];

/** The public pages' footer. The admin and signed-in areas have none. */
export function SiteFooter() {
  return (
    <footer className="site-footer mt-20 shrink-0 border-t border-white/10 bg-accent-strong text-[#e6ece8] [&_:focus-visible]:outline-white">
      <div className="mx-auto grid max-w-wide grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-8 px-(--gutter) pt-14 pb-10">
        <div>
          <p className="mb-2.5 font-serif text-[1.5rem] font-semibold text-white">EstateAI</p>
          <p className="max-w-xs text-[0.9375rem] leading-relaxed text-[#c9d4ce]">Property for sale and rent in Karachi, with AI help to search and list.</p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <p className="mb-3 text-[0.8125rem] font-bold tracking-[0.1em] text-white/80 uppercase">{column.title}</p>
            <ul className="grid list-none gap-2.5 p-0 text-[0.9375rem]">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-[#e6ece8] transition-colors hover:text-white hover:underline underline-offset-4">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/15">
        <p className="mx-auto max-w-wide px-(--gutter) py-5 text-[0.8125rem] text-[#b9c6bf]">A final-year project. Photographs from Unsplash are for illustration.</p>
      </div>
    </footer>
  );
}
