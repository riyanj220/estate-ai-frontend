"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { components } from "@/api/schema";
import { ErrorCard, LoadingSkeleton } from "@/components/ui/state-blocks";
import { getApi } from "@/lib/http/api";
import { withTimeout } from "@/lib/forms/forms";
import { formatResetDate as formatDate } from "@/lib/account/publication-allowance";
import { failureMessage, thrownMessage } from "@/lib/http/request-errors";
import { STATUS_LABELS, useSessionGone } from "../moderation-shared";

type Flag = components["schemas"]["ListingFlag"];
type Kind = Flag["kind"];

const KINDS: Record<Kind, string> = { duplicate: "Possible duplicate", suspicious: "Suspicious" };

type List = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; rows: Flag[]; next: string | null };

function why(flag: Flag): string {
  if (flag.kind === "suspicious") return `Open reports from ${flag.reporter_count} different people within 7 days.`;
  return `Same owner, locality and area, with a near-identical ${flag.matched.join(" and ")}.`;
}

function FlaggedLink({ listing }: { listing: Flag["listing"] }) {
  return (
    <p className="account-text">
      <Link href={`/admin/listings/${listing.id}`} className="text-link">
        {listing.title ?? "Untitled listing"}
      </Link>{" "}
      <span className="muted">{STATUS_LABELS[listing.status as keyof typeof STATUS_LABELS] ?? listing.status}</span>
    </p>
  );
}

/** The advisory flags (Story 9.6). Nothing here changes a Listing; actions are on the Listing's review page. */
export function FlagsReview() {
  const router = useRouter();
  const gone = useSessionGone("/admin/flags");
  const [kind, setKind] = useState<Kind | "">("");
  const [list, setList] = useState<List>({ kind: "loading" });
  const ticket = useRef(0);

  const read = useCallback(
    async (wanted: Kind | "", after: string | null = null, kept: Flag[] = []) => {
      const mine = ++ticket.current;
      try {
        const cursor = after ? (new URL(after, window.location.origin).searchParams.get("cursor") ?? undefined) : undefined;
        const api = await getApi();
        const { data, response } = await withTimeout((signal) => api.GET("/api/v1/admin/flags", { params: { query: { kind: wanted || undefined, cursor } }, cache: "no-store", signal }));
        if (mine !== ticket.current) return;
        if (response.ok && Array.isArray(data?.results)) return setList({ kind: "ready", rows: [...kept, ...data.results], next: data.next });
        if (response.status === 401) return await gone();
        if (response.status === 404) router.refresh();
        setList({ kind: "error", message: failureMessage(response.status, response.headers.get("Retry-After")) });
      } catch (thrown) {
        if (mine === ticket.current) setList({ kind: "error", message: thrownMessage(thrown) });
      }
    },
    [gone, router],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the state is set after the request answers
    void read(kind);
  }, [read, kind]);

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-5">
        <p className="eyebrow mb-2">Advisory signals</p>
        <h1 className="page-title mb-2">Flags</h1>
        <p className="muted mb-0">Flags are advice from fixed rules. They never change a listing.</p>
      </header>
      <div className="field max-w-xs">
        <label htmlFor="flag-kind">Kind</label>
        <select
          id="flag-kind"
          value={kind}
          onChange={(event) => {
            setList({ kind: "loading" });
            setKind(event.target.value as Kind | "");
          }}
        >
          <option value="">All flags</option>
          {Object.entries(KINDS).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </div>
      {list.kind === "loading" && <LoadingSkeleton label="Loading flags…" variant="list" />}
      {list.kind === "error" && <ErrorCard title="Flags unavailable" message={list.message} onRetry={() => void read(kind)} />}
      {list.kind === "ready" && list.rows.length === 0 && <p className="card py-12 text-center text-muted">No flags.</p>}
      {list.kind === "ready" && list.rows.length > 0 && (
        <ul className="grid list-none gap-4 p-0" aria-label="Flags">
          {list.rows.map((flag) => (
            <li key={flag.id} className="card space-y-2" data-testid="flag-row">
              <h2 className="section-title mb-1">{KINDS[flag.kind]}</h2>
              <FlaggedLink listing={flag.listing} />
              {flag.other_listing && <FlaggedLink listing={flag.other_listing} />}
              <p className="muted mb-0 text-[0.875rem]">
                {why(flag)} Flagged {formatDate(flag.flagged_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
      {list.kind === "ready" && list.next && (
        <button type="button" className="secondary-button" onClick={() => void read(kind, list.next, list.rows)}>
          Load more
        </button>
      )}
    </div>
  );
}
