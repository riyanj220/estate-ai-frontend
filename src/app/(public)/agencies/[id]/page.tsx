import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ListingResults } from "@/components/listing/listing-results";
import { browseHref, canonicalQuery, valuesOf } from "@/lib/search/listing-filters";
import { BROWSE_PATH, agencyPath, fetchAgency, fetchBrowse, fetchFilterSchema, fetchPlaces } from "@/lib/listing/public-listings";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await fetchAgency((await params).id);
  return { title: `${result.kind === "ok" ? result.agency.name : "Agency"} | EstateAI` };
}

/** An Agency's public profile and Listings (Story 3.8), rendered on the server; the URL query is the filter state, as on /listings. */
export default async function AgencyPage({ params, searchParams }: Props) {
  const { id } = await params;
  const found = await fetchAgency(id);
  if (found.kind === "not_found") notFound();
  const path = agencyPath(encodeURIComponent(id));
  const { query, changed } = canonicalQuery(await searchParams);
  if (changed) redirect(browseHref(path, query));
  const back = (
    <p className="mb-5">
      <Link
        href={BROWSE_PATH}
        className="inline-flex min-h-11 items-center gap-2 font-semibold text-accent before:content-['←'_/_''] before:transition-transform hover:underline hover:before:-translate-x-1"
      >
        Back to browse
      </Link>
    </p>
  );
  if (found.kind === "error") {
    return (
      <>
        <h1 className="page-title">Agency</h1>
        <div className="card" data-testid="agency-error">
          <p>We could not load this agency right now.</p>
          <p className="mt-3">
            <a href={browseHref(path, query)} className="secondary-button no-underline">
              Try again
            </a>
          </p>
        </div>
        {back}
      </>
    );
  }
  const [result, schema, places] = await Promise.all([fetchBrowse(query, id), fetchFilterSchema(), fetchPlaces(valuesOf(query, "city"))]);
  // The Agency stopped being public between the two reads.
  if (result.kind === "not_found") notFound();
  const { name, logoUrl, description, verified } = found.agency;
  return (
    <>
      <div className="app-wide">
        {back}
        <section className="card agency-profile mb-8 wrap-anywhere" data-testid="agency-profile">
          <div className="flex flex-wrap items-center gap-4">
            {logoUrl && (
              // Same-origin and public only while the Agency is Active, so never the image optimiser.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={`Logo of ${name}`} className="size-16 rounded-2xl border border-line bg-surface object-contain p-1.5" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="page-title mb-0">{name}</h1>
                {verified ? (
                  <span className="rounded-full bg-accent px-3 py-0.5 text-[0.8125rem] font-bold text-accent-text">Verified agency</span>
                ) : (
                  <span className="rounded-full bg-sand px-3 py-0.5 text-[0.8125rem] font-medium text-muted">Not verified</span>
                )}
              </div>
            </div>
          </div>
          {description && <p className="mt-4 whitespace-pre-line wrap-anywhere leading-relaxed text-muted">{description}</p>}
        </section>
        <section aria-labelledby="agency-listings-title">
          <h2 id="agency-listings-title" className="section-title mb-4">
            Listings
          </h2>
          <ListingResults path={path} query={query} result={result} schema={schema} places={places} empty="This agency has no published listings." />
        </section>
      </div>
    </>
  );
}
