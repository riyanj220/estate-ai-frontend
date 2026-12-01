"use client";

import Link from "next/link";
import { useCallback } from "react";
import type { components } from "@/api/schema";
import { ErrorCard, LoadingSkeleton } from "@/components/ui/state-blocks";
import { getApi } from "@/lib/http/api";
import { STATUS_LABELS, useAdminRead } from "./moderation-shared";

type Counts = components["schemas"]["AdminDashboard"];

/** Platform counts (Story 10.8), taken when the page loads. */
export function Dashboard() {
  const send = useCallback(async (signal: AbortSignal) => (await getApi()).GET("/api/v1/admin/dashboard", { cache: "no-store", signal }), []);
  const { data, failure, reload } = useAdminRead<Counts>(send, "/admin");
  return (
    <section aria-labelledby="overview-title" className="space-y-6">
      <h2 id="overview-title" className="section-title mb-0">
        Platform overview
      </h2>
      {failure && <ErrorCard title="Overview unavailable" message={failure} onRetry={() => void reload()} />}
      {!data && !failure && <LoadingSkeleton label="Loading counts…" variant="metrics" />}
      {data && (
        <div data-testid="dashboard" className="grid gap-6 lg:grid-cols-2">
          <Block title="Totals">
            <Count label="Individual accounts" value={data.individual_accounts} href="/admin/accounts" />
            <Count label="Agency accounts" value={data.agency_accounts} href="/admin/accounts" />
            <Count label="Published listings" value={data.published_listings} href="/admin/listings" />
          </Block>
          <Block title="Needs attention" highlight>
            <Count label="Pending verification requests" value={data.pending_verifications} href="/admin/verification" />
            <Count label="Unresolved reports" value={data.unresolved_reports} href="/admin/reports" />
          </Block>
          <Block title="Listings by status">
            {Object.entries(STATUS_LABELS).map(([status, label]) => (
              <Count key={status} label={label} value={data.listings_by_status[status as keyof typeof STATUS_LABELS]} />
            ))}
          </Block>
          <Block title={`Last ${data.activity.days} days`}>
            <Count label="New accounts" value={data.activity.new_accounts} />
            <Count label="New listings" value={data.activity.new_listings} />
            <Count label="Messages sent" value={data.activity.messages_sent} />
          </Block>
        </div>
      )}
    </section>
  );
}

function Block({ title, highlight = false, children }: { title: string; highlight?: boolean; children: React.ReactNode }) {
  return (
    <section className={`card ${highlight ? "border-accent/25 bg-accent-soft/25" : ""}`} aria-label={title}>
      <h3 className="section-title mb-4">{title}</h3>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10.5rem),1fr))] gap-3">{children}</dl>
    </section>
  );
}

function Count({ label, value, href }: { label: string; value: number; href?: string }) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-4">
      <dt className="text-[0.8125rem] font-medium text-muted">{label}</dt>
      <dd className="mt-2 font-serif text-[2rem] leading-none font-semibold text-accent" data-testid={`count-${label.toLowerCase().replaceAll(" ", "-")}`}>
        {href ? (
          <Link href={href} className="text-link inline-flex items-baseline gap-2 no-underline hover:underline" aria-label={`${value} ${label.toLowerCase()}`}>
            {value}
          </Link>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}
