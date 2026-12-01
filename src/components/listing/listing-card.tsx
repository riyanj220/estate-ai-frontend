import Link from "next/link";
import { AdvertiserLine } from "@/components/listing/advertiser-line";
import { priceParts } from "@/components/listing/listing-facts";
import { RetryImage } from "@/components/ui/retry-image";
import { NOT_SET, areaSummary, summaryOf } from "@/lib/listing/listing-labels";
import { BROWSE_PATH, publishedText, type PublicCard } from "@/lib/listing/public-listings";

const COVER = "block aspect-4/3 w-full rounded-none object-cover";

/** One public Listing as a card (browse and favourites). `children` are the card's actions. */
export function ListingCard({ card, children, testId = "browse-card" }: { card: PublicCard; children?: React.ReactNode; testId?: string }) {
  const { listing, coverUrl, publishedOn } = card;
  const { fields, details } = listing;
  const title = fields.title ?? "Untitled listing";
  const place = [card.localityName, card.cityName].filter(Boolean).join(", ");
  const rooms = [details.bedrooms && `Bedrooms: ${details.bedrooms}`, details.bathrooms && `Bathrooms: ${details.bathrooms}`].filter(Boolean).join(" · ");
  const area = areaSummary(fields);
  const price = priceParts(fields);
  return (
    <li className="card relative cursor-pointer" data-testid={testId}>
      <div className="relative overflow-hidden bg-sand">
        {coverUrl ? (
          <RetryImage url={coverUrl} alt={`Cover image of ${title}`} label={`the cover of ${title}`} className={`image-thumb ${COVER}`} failedClassName={`image-thumb image-failed ${COVER}`} />
        ) : (
          <div className={`image-thumb flex items-center justify-center bg-sand text-[0.875rem] font-medium text-muted ${COVER}`}>No image</div>
        )}
        {(fields.purpose === "sale" || fields.purpose === "rent") && (
          <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-[0.75rem] font-bold text-accent shadow-xs" aria-hidden="true">
            For {fields.purpose}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-5 pt-4 pb-5">
        <p className="font-serif text-[1.3125rem] leading-tight font-semibold text-accent">
          {price.amount}{" "}
          {price.basis && <span className="font-sans text-[0.8125rem] font-medium text-muted">{price.basis}</span>}
        </p>
        <h2 className="mt-2 line-clamp-2 min-h-[2.75rem] text-[1.0625rem] leading-[1.35] font-semibold text-text">
          <Link
            href={`${BROWSE_PATH}/${listing.id}`} // Stretched over the whole card, so a click anywhere opens the listing; other controls sit above it.
            className="text-link text-text no-underline after:absolute after:inset-0 hover:underline focus-visible:-outline-offset-2"
          >
            {title}
          </Link>
        </h2>
        <p className="mt-1 min-h-[1.25rem] truncate text-[0.875rem] text-muted">{place}</p>
        <div className="mt-3 grid gap-1 border-y border-line py-2.5 text-[0.8125rem]">
          <p className="text-muted">{summaryOf(fields)}</p>
          <p className="min-h-[1.25rem] font-medium text-text">
            {[area !== NOT_SET ? area : "", rooms].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="mt-auto pt-3 space-y-1.5">
          {card.advertiser && <AdvertiserLine advertiser={card.advertiser} testId="browse-advertiser" />}
          {publishedOn && (
            <p className="hint mb-0 text-[0.8125rem]">
              Published <time dateTime={publishedOn}>{publishedText(publishedOn)}</time>
            </p>
          )}
          {children && <div className="pt-1">{children}</div>}
        </div>
      </div>
    </li>
  );
}
