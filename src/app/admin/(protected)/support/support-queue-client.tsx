"use client";

import { useCallback, useEffect, useState } from "react";
import { ChatPanes } from "@/components/chat/chat-panes";
import { SupportRow } from "@/components/support/support-row";
import { SupportThread } from "@/components/support/support-thread";
import { useLiveEvents } from "@/lib/messaging/live";
import type { components } from "@/api/schema";
import { ErrorCard, LoadingSkeleton } from "@/components/ui/state-blocks";
import { getApi } from "@/lib/http/api";
import { formatResetDate as formatDate } from "@/lib/account/publication-allowance";
import { SUPPORT_CATEGORIES, SUPPORT_SEEN } from "@/lib/support/support";
import { useFormFeedback } from "@/lib/forms/use-form-feedback";
import { cursorOf, useAdminRead, useAdminWrite } from "../moderation-shared";

type Page = components["schemas"]["AdminSupportQueue"];
type Row = Page["results"][number];
type Status = Row["status"];

const LABELS: Record<Status, string> = { open: "Open", closed: "Closed" };
const CHANGED = "This request has changed. The list has been reloaded.";

const label = (row: Row) => row.masked_email ?? "Closed account";

/** The support queue (Story 10.9). The list holds no message text: opening a request shows its conversation, live. */
export function SupportQueue() {
  const [status, setStatus] = useState<Status>("open");
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [selected, setSelected] = useState<Row | null>(null);
  const { announcement, announce, resetAnnouncement, notice, setNotice, showNotice, noticeRef } = useFormFeedback();
  const send = useCallback(
    async (signal: AbortSignal) => (await getApi()).GET("/api/v1/admin/support-requests", { params: { query: { status, cursor } }, cache: "no-store", signal }),
    [status, cursor],
  );
  const { data, failure, reload, gone } = useAdminRead<Page>(send, "/admin/support");
  const { working, write } = useAdminWrite(gone, (message) => (message ? showNotice(message) : setNotice("")));

  const refresh = useCallback(() => void reload(), [reload]);
  useEffect(() => {
    window.addEventListener(SUPPORT_SEEN, refresh);
    return () => window.removeEventListener(SUPPORT_SEEN, refresh);
  }, [refresh]);
  useLiveEvents(
    true,
    (event) => {
      if (event.type === "support.updated") refresh();
    },
    refresh,
  );

  function show(wanted: Status, after?: string) {
    resetAnnouncement();
    setNotice("");
    setSelected(null);
    setStatus(wanted);
    setCursor(after);
  }

  function close(row: Row) {
    void write<Row>(
      async (csrf, signal) =>
        (await getApi()).POST("/api/v1/admin/support-requests/{request_id}/close", {
          params: { path: { request_id: row.id } },
          headers: { "X-CSRFToken": csrf },
          cache: "no-store",
          signal,
        }),
      {
        done: () => {
          setSelected(null);
          announce("The request was closed.");
          void reload();
        },
        conflict: () => {
          setSelected(null);
          showNotice(CHANGED);
          void reload();
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-5">
        <p className="eyebrow mb-2">Customer operations</p>
        <h1 className="page-title mb-2">Support requests</h1>
        <p className="muted mb-0">Conversations with account holders, oldest first. Replying or closing notifies the sender.</p>
      </header>
      {/* The one live region of this page. */}
      <p role="status" aria-live="polite" className={announcement && !notice ? "rounded-xl bg-accent-soft p-4 font-semibold text-accent" : "sr-only"} data-testid="support-announcement">
        {announcement}
      </p>
      {notice && (
        <p ref={noticeRef} tabIndex={-1} className="notice" data-testid="support-notice">
          {notice}
        </p>
      )}
      <div className="field max-w-xs">
        <label htmlFor="support-filter">Show</label>
        <select id="support-filter" value={status} onChange={(event) => show(event.target.value as Status)}>
          {Object.entries(LABELS).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </div>
      <ChatPanes
        height="h-[calc(100dvh-22rem)] min-h-[32rem]"
        open={selected !== null}
        list={
          <>
            <h2 id="queue-title" className="border-b border-line bg-surface px-5 py-4 font-serif text-[1.375rem] leading-tight font-semibold">
              {LABELS[status]} requests
            </h2>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {failure && <ErrorCard title="Queue unavailable" message={failure} onRetry={() => void reload()} />}
              {!failure && !data && <LoadingSkeleton label="Loading requests…" variant="list" />}
              {data && data.results.length === 0 && <p className="m-2 rounded-2xl border border-line bg-surface p-6 text-center text-muted">No requests.</p>}
              {data && data.results.length > 0 && (
                <ul className="grid list-none gap-1 p-0" aria-label="Requests">
                  {data.results.map((row) => (
                    <SupportRow
                      key={row.id}
                      initial={label(row).slice(0, 1)}
                      title={label(row)}
                      label={`Open request from ${label(row)}`}
                      detail={[SUPPORT_CATEGORIES[row.category], row.account_type === "agency" ? "Agency" : "Individual", row.account_state === "suspended" ? "Suspended" : null, `Sent ${formatDate(row.submitted_at)}`]
                        .filter(Boolean)
                        .join(" · ")}
                      unread={row.unread_count}
                      selected={selected?.id === row.id}
                      onOpen={() => {
                        resetAnnouncement();
                        setNotice("");
                        setSelected(row);
                      }}
                    />
                  ))}
                </ul>
              )}
              {(data?.next || cursor) && (
                <div className="image-actions p-2">
                  {data?.next && (
                    <button type="button" className="secondary-button" onClick={() => show(status, cursorOf(data.next))}>
                      Next page
                    </button>
                  )}
                  {cursor && (
                    <button type="button" className="secondary-button" onClick={() => show(status)}>
                      First page
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        }
      >
        {selected ? (
          <section key={selected.id} className="flex min-h-0 flex-1 flex-col" aria-label="Selected request" data-testid="support-selected">
            <SupportThread
              side="admin"
              id={selected.id}
              title={label(selected)}
              subtitle={`${SUPPORT_CATEGORIES[selected.category]} · ${LABELS[selected.status]}`}
              other="Account holder"
              closed={selected.status === "closed"}
              actions={
                <div className="flex gap-3">
                  <button type="button" className="text-link min-h-11 cursor-pointer text-[0.875rem]" onClick={() => setSelected(null)}>
                    Back to list
                  </button>
                  {selected.status === "open" && (
                    <button type="button" className="secondary-button" aria-disabled={working || undefined} onClick={() => close(selected)}>
                      Close request
                    </button>
                  )}
                </div>
              }
              onSessionGone={gone}
              onChanged={refresh}
            />
          </section>
        ) : (
          <p className="m-auto max-w-72 p-8 text-center text-muted">Choose a request to read it and reply.</p>
        )}
      </ChatPanes>
    </div>
  );
}
