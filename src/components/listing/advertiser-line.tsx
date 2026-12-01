import Link from "next/link";
import { agencyPath, type Advertiser } from "@/lib/listing/public-listings";

/** Who advertises a public Listing (Story 3.6), as text a screen reader reads in order; an Agency's name links to its page (3.8). */
export function AdvertiserLine({ advertiser, testId }: { advertiser: Advertiser; testId: string }) {
  if (advertiser.type === "individual") {
    return (
      <div className="advertiser mb-0 text-[0.875rem] text-muted" data-testid={testId}>
        <p>Listed by an individual</p>
      </div>
    );
  }
  return (
    <div className="advertiser mb-0 text-[0.875rem]" data-testid={testId}>
      {advertiser.logoUrl && (
        // Decorative (the name is beside it); same-origin and public only while the Agency is Active, so never the image optimiser.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={advertiser.logoUrl} alt="" loading="lazy" className="size-7 rounded-lg border border-line bg-surface object-contain p-0.5" />
      )}
      <p className="text-muted">
        {advertiser.name ? "Listed by agency: " : "Listed by "}
        {advertiser.id ? (
          <Link href={agencyPath(advertiser.id)} className="text-link font-medium" prefetch={false}>
            {advertiser.name ?? "an agency"}
          </Link>
        ) : (
          (advertiser.name ?? "an agency")
        )}
      </p>
      {advertiser.verified && <span className="rounded-full bg-accent px-2.5 py-0.5 text-[0.75rem] font-semibold text-accent-text">Verified agency</span>}
    </div>
  );
}
