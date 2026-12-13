import Link from "next/link";
import { FilterPanel } from "@/components/listing/filter-panel";
import { ListingCard } from "@/components/listing/listing-card";
import { SaveButton } from "@/components/listing/save-button";
import { EmptyState, ErrorCard } from "@/components/ui/state-blocks";
import { ResultsView } from "@/components/map/results-view";
import { priceText } from "@/components/listing/listing-facts";
import { pinsOf } from "@/lib/map/places";
import { FavouritesProvider } from "@/lib/listing/favourites";
import { browseHref, parameterTitle, without, type FilterSchema, type Places } from "@/lib/search/listing-filters";
import { fetchAreas, type BrowseResult } from "@/lib/listing/public-listings";

type Props = {
  path: string;
  query: URLSearchParams;
  result: Exclude<BrowseResult, { kind: "not_found" }>;
  schema: FilterSchema | null;
  places: Places;
  /** Said when there is nothing to show and no filter is applied. */
  empty: string;
};

/** The filter panel, the cards and the paging of a public list (the marketplace and one Agency's), with all its states. */
export async function ListingResults({ path, query, result, schema, places, empty }: Props) {
  const href = (search: URLSearchParams) => browseHref(path, search);
  const firstPage = without(query, "cursor");
  const narrowed = [...firstPage.keys()].some((name) => name !== "sort" && name !== "limit");
  const problems = result.kind === "bad_request" ? result.problems : {};
  // A refused cursor alone is a bad page link; any other refused parameter is a bad filter.
  const refused = Object.keys(problems).filter((name) => name !== "cursor");

  const areas = result.kind === "ok" ? await fetchAreas(result.cards.map((card) => card.localityId)) : [];
  return (
    <>
      {schema ? (
        <FilterPanel path={path} schema={schema} places={places} query={firstPage} problems={problems} />
      ) : (
        <p className="card filter-form" data-testid="filters-unavailable">
          The filters are not available right now.{" "}
          <a href={href(query)} className="text-link">
            Reload
          </a>
          {narrowed && (
            <>
              {" "}
              <Link href={path} className="text-link">
                Clear all filters
              </Link>
            </>
          )}
        </p>
      )}
      {result.kind === "error" && (
        <ErrorCard
          testId="browse-error"
          title="Listings unavailable"
          message="We could not load the listings right now."
          action={
            <a href={href(query)} className="secondary-button no-underline">
              Try again
            </a>
          }
        />
      )}
      {result.kind === "bad_request" &&
        (refused.length > 0 ? (
          <div className="notice" role="alert" data-testid="browse-bad-filters">
            <p className="font-semibold text-error">Some filters could not be used.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[0.9375rem]">
              {refused.map((name) => (
                <li key={name}>
                  {parameterTitle(name, schema)}: {problems[name]}{" "}
                  <Link href={href(without(query, name))} className="text-link font-semibold">
                    Remove<span className="sr-only"> {parameterTitle(name, schema)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-3">
              <Link href={path} className="text-link font-semibold">
                Show all listings
              </Link>
            </p>
          </div>
        ) : (
          <EmptyState
            testId="browse-bad-page"
            title="Invalid page link"
            description="That page link is not valid."
            action={
              <Link href={href(firstPage)} className="secondary-button no-underline">
                Go to the first page
              </Link>
            }
          />
        ))}
      {result.kind === "ok" && (
        <>
          {result.cards.length === 0 ? (
            <EmptyState
              testId="browse-empty"
              title={narrowed ? "No listings match these filters." : empty}
              description={narrowed ? "Try broadening or clearing your filters." : undefined}
              icon={
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              }
              action={
                narrowed ? (
                  <Link href={path} className="secondary-button no-underline">
                    Show all listings
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <ResultsView
              {...pinsOf(
                result.cards.map((card) => ({
                  id: card.listing.id,
                  title: card.listing.fields.title ?? "Untitled listing",
                  price: priceText(card.listing.fields),
                  localityId: card.localityId,
                })),
                areas,
              )}
            >
              <FavouritesProvider>
                <ul className="browse-grid" aria-label="Listings">
                  {result.cards.map((card) => (
                    <ListingCard key={card.listing.id} card={card}>
                      <SaveButton listingId={card.listing.id} title={card.listing.fields.title ?? "Untitled listing"} />
                    </ListingCard>
                  ))}
                </ul>
              </FavouritesProvider>
            </ResultsView>
          )}
          {(query.has("cursor") || result.nextCursor) && (
            <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {query.has("cursor") && (
                <Link href={href(firstPage)} className="secondary-button no-underline">
                  Back to the first page
                </Link>
              )}
              {result.nextCursor && (
                <Link href={href(new URLSearchParams([...firstPage, ["cursor", result.nextCursor]]))} className="primary-button no-underline" data-testid="browse-next">
                  Next page
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}
