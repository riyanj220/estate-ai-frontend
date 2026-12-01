"use client";

import { useCallback, useState } from "react";
import type { components } from "@/api/schema";
import { LoadingSkeleton } from "@/components/ui/state-blocks";
import { getApi } from "@/lib/http/api";
import { cursorOf, useAdminRead } from "../moderation-shared";

type Page = components["schemas"]["AuditPage"];
type Filters = { actor: string; action: string; target_type: string; target: string; date_from: string; date_to: string };

const NONE: Filters = { actor: "", action: "", target_type: "", target: "", date_from: "", date_to: "" };
const when = (value: string) => new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "medium" });

/** The audit trail (Story 10.7): read only. */
export function AuditTrail() {
  const [filters, setFilters] = useState<Filters>(NONE);
  const [applied, setApplied] = useState<Filters>(NONE);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const send = useCallback(
    async (signal: AbortSignal) => {
      const query = Object.fromEntries(Object.entries(applied).filter(([, value]) => value));
      return (await getApi()).GET("/api/v1/admin/audit-records", { params: { query: { ...query, cursor } }, cache: "no-store", signal });
    },
    [applied, cursor],
  );
  const { data, failure } = useAdminRead<Page>(send, "/admin/audit");
  const [actions, setActions] = useState<string[]>([]);
  if (data && data.actions.length !== actions.length) setActions(data.actions); // kept while a refused filter is shown

  const input = (name: keyof Filters, label: string, type: string) => (
    <div className="field">
      <label htmlFor={`audit-${name}`}>{label}</label>
      <input id={`audit-${name}`} type={type} autoComplete="off" value={filters[name]} onChange={(event) => setFilters({ ...filters, [name]: event.target.value })} />
    </div>
  );

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-5">
        <p className="eyebrow mb-2">Compliance</p>
        <h1 className="page-title mb-2">Audit log</h1>
        <p className="muted mb-0">Records cannot be changed or deleted. Times are Karachi time.</p>
      </header>
      <form
        aria-label="Filter records"
        className="card grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-3 [&_.field]:mb-0"
        onSubmit={(event) => {
          event.preventDefault();
          setCursor(undefined);
          setApplied({ ...filters, actor: filters.actor.trim(), target: filters.target.trim(), target_type: filters.target_type.trim() });
        }}
      >
        {input("actor", "Actor account id", "text")}
        <div className="field">
          <label htmlFor="audit-action">Action</label>
          <select id="audit-action" value={filters.action} onChange={(event) => setFilters({ ...filters, action: event.target.value })}>
            <option value="">All actions</option>
            {actions.map((action) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </select>
        </div>
        {input("target_type", "Target type", "text")}
        {input("target", "Target id", "text")}
        {input("date_from", "From date", "date")}
        {input("date_to", "To date", "date")}
        <div className="sm:col-span-2 lg:col-span-3">
          <button type="submit" className="primary-button">
            Apply filters
          </button>
        </div>
      </form>
      {failure && <p role="alert" className="notice">{failure}</p>}
      {!data && !failure && <LoadingSkeleton label="Loading records…" variant="list" />}
      {data && !failure && data.results.length === 0 && <p className="card py-10 text-center text-muted">No records.</p>}
      {data && !failure && data.results.length > 0 && (
        <section className="card p-0 overflow-hidden">
          <ul className="listing-list mb-0 px-5 sm:px-6" aria-label="Audit records">
            {data.results.map((row) => (
              <li key={row.id} className="listing-item flex-col items-start gap-1 py-4" data-testid="audit-row">
                <p className="account-text font-semibold text-text">
                  {row.action} · <span className="font-normal text-muted">{when(row.created_at)}</span>
                </p>
                <p className="muted account-text mb-0 text-[0.875rem]">
                  By {row.actor_email ?? row.actor_kind}
                  {row.actor_id ? ` (${row.actor_id})` : ""} · On {row.target_type} {row.target_id}
                </p>
                {row.reason && <p className="account-text text-[0.875rem] text-text">Reason: {row.reason}</p>}
                {Object.keys(row.details).length > 0 && (
                  <p className="muted account-text mb-0 text-[0.8125rem]">
                    {Object.entries(row.details)
                      .map(([key, value]) => `${key}: ${String(value)}`)
                      .join(", ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {(cursor || data?.next) && (
        <div className="image-actions">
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
    </div>
  );
}
