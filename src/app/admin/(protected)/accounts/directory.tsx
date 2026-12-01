"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import type { components } from "@/api/schema";
import { LoadingSkeleton } from "@/components/ui/state-blocks";
import { STATE_LABELS, typeLabel } from "@/lib/account/account";
import { getApi } from "@/lib/http/api";
import { formatResetDate as formatDate } from "@/lib/account/publication-allowance";
import { cursorOf, useAdminRead } from "../moderation-shared";

type Page = components["schemas"]["DirectoryPage"];
type Row = Page["results"][number];
type Filters = { q: string; type: Row["account_type"] | ""; state: Row["state"] | "" };

/** The account directory (Story 10.4): names and masked emails only. The search is not put in the page address. */
export function Directory() {
  const [filters, setFilters] = useState<Filters>({ q: "", type: "", state: "" });
  const [applied, setApplied] = useState<Filters>(filters);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const send = useCallback(
    async (signal: AbortSignal) =>
      (await getApi()).GET("/api/v1/admin/accounts", {
        params: { query: { q: applied.q || undefined, type: applied.type || undefined, state: applied.state || undefined, cursor } },
        cache: "no-store",
        signal,
      }),
    [applied, cursor],
  );
  const { data, failure } = useAdminRead<Page>(send, "/admin/accounts");

  return (
    <section className="card mb-6" aria-labelledby="directory-title">
      <h2 id="directory-title" className="section-title mb-4">
        Directory
      </h2>
      <form
        aria-label="Search accounts"
        className="mb-5 grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_auto] [&_.field]:mb-0"
        onSubmit={(event) => {
          event.preventDefault();
          setCursor(undefined);
          setApplied({ ...filters, q: filters.q.trim() });
        }}
      >
        <div className="field">
          <label htmlFor="directory-q">Name or account id</label>
          <input id="directory-q" type="search" maxLength={100} autoComplete="off" value={filters.q} onChange={(event) => setFilters({ ...filters, q: event.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="directory-type">Type</label>
          <select id="directory-type" value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value as Filters["type"] })}>
            <option value="">All</option>
            <option value="individual">Individual</option>
            <option value="agency">Agency</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="directory-state">State</label>
          <select id="directory-state" value={filters.state} onChange={(event) => setFilters({ ...filters, state: event.target.value as Filters["state"] })}>
            <option value="">All</option>
            {Object.entries(STATE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="secondary-button min-h-12">
          Search
        </button>
      </form>
      {failure && <p role="alert" className="state-note mb-3">{failure}</p>}
      {!data && !failure && <LoadingSkeleton label="Loading accounts…" variant="list" />}
      {data && data.results.length === 0 && <p className="rounded-xl bg-sand px-4 py-8 text-center text-muted">No accounts.</p>}
      {data && data.results.length > 0 && (
        <ul className="listing-list border-t border-line pt-2" aria-label="Accounts">
          {data.results.map((row) => (
            <li key={row.id} className="listing-item" data-testid="account-row">
              <div className="min-w-0 flex-1">
                <p className="account-text">
                  <Link href={`/admin/accounts/${row.id}`} className="text-link font-semibold">
                    {row.display_name || row.masked_email}
                  </Link>
                </p>
                <p className="muted account-text mb-0 text-[0.875rem]">
                  {[typeLabel(row.account_type), STATE_LABELS[row.state], row.masked_email, `Joined ${formatDate(row.created_at)}`].join(" · ")}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {(cursor || data?.next) && (
        <div className="image-actions mt-4">
          {cursor && (
            <button type="button" className="secondary-button" onClick={() => setCursor(undefined)}>
              First page
            </button>
          )}
          {data?.next && (
            <button type="button" className="secondary-button" onClick={() => setCursor(cursorOf(data.next))}>
              Next page
            </button>
          )}
        </div>
      )}
    </section>
  );
}
