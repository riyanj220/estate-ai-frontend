"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import type { components } from "@/api/schema";
import { LoadingSkeleton } from "@/components/ui/state-blocks";
import { getApi } from "@/lib/http/api";
import { formatResetDate as formatDate } from "@/lib/account/publication-allowance";
import { useAdminRead, useAdminWrite, words } from "../moderation-shared";

type Oversight = components["schemas"]["AiOversight"];
type Switch = Oversight["switches"][number];

/** AI feature status, failures and the valuation model (Story 10.6). No content or personal data. */
export function AiOversight() {
  const send = useCallback(async (signal: AbortSignal) => (await getApi()).GET("/api/v1/admin/ai-oversight", { cache: "no-store", signal }), []);
  const { data, failure, reload, gone } = useAdminRead<Oversight>(send, "/admin/ai");
  const [notice, setNotice] = useState("");
  const { working, write } = useAdminWrite(gone, setNotice);

  function toggle(item: Switch) {
    void write<components["schemas"]["AiSwitch"]>(
      async (csrf, signal) =>
        (await getApi()).POST("/api/v1/admin/ai-oversight/switches/{name}", {
          params: { path: { name: item.name } },
          body: { enabled: !item.enabled },
          headers: { "X-CSRFToken": csrf },
          cache: "no-store",
          signal,
        }),
      {
        done: (state) => {
          setNotice(`${state.label} is now ${state.enabled ? "on" : "off"}.`);
          void reload();
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-5">
        <p className="eyebrow mb-2">Intelligence controls</p>
        <h1 className="page-title mb-0">AI oversight</h1>
      </header>
      <p role="status" aria-live="polite" className={notice ? "rounded-xl bg-accent-soft p-4 font-semibold text-accent" : "sr-only"} data-testid="ai-notice">
        {notice}
      </p>
      {failure && <p role="alert" className="notice">{failure}</p>}
      {!data && !failure && <LoadingSkeleton label="Loading…" variant="card" />}
      {data && (
        <div className="space-y-6">
          <section className="card" aria-labelledby="switches-title">
            <h2 id="switches-title" className="section-title">
              Features
            </h2>
            <p className="muted">A feature that is off tells people it is unavailable; manual forms and filters keep working.</p>
            <ul aria-label="AI features" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {data.switches.map((item) => (
                <li key={item.name} data-testid="ai-switch" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-bg/60 p-4">
                  <p className="font-medium text-text">
                    {item.label}: <strong className={item.enabled ? "text-accent" : "text-muted"}>{item.enabled ? "On" : "Off"}</strong>
                  </p>
                  <button type="button" className="secondary-button min-h-9 px-4 py-1 text-[0.875rem]" aria-label={`Turn ${item.enabled ? "off" : "on"} ${item.label}`} aria-disabled={working || undefined} onClick={() => toggle(item)}>
                    {item.enabled ? "Turn off" : "Turn on"}
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card" aria-labelledby="calls-title">
              <h2 id="calls-title" className="section-title mb-3">
                Requests in the last {data.window_days} days
              </h2>
              {data.calls.length === 0 ? (
                <p className="muted mb-0">No requests.</p>
              ) : (
                <ul aria-label="AI requests" className="divide-y divide-line border-t border-line">
                  {data.calls.map((row) => (
                    <li key={row.feature} className="account-text py-3 text-[0.9375rem]">
                      <span className="font-semibold text-text">{words(row.feature)}</span>: {row.total} requests, {row.failed} failed (
                      {Object.entries(row.outcomes)
                        .map(([outcome, count]) => `${words(outcome)} ${count}`)
                        .join(", ")}
                      )
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="card space-y-4" aria-labelledby="valuation-title">
              <div>
                <h2 id="valuation-title" className="section-title mb-2">
                  Valuation model
                </h2>
                <p className="rounded-xl bg-accent-soft px-3.5 py-2.5 text-[0.9375rem] font-medium text-accent" data-testid="valuation-model">
                  {data.valuation_model ? `${data.valuation_model.name} version ${data.valuation_model.version}, trained ${formatDate(data.valuation_model.trained_at)}` : "No model is deployed."}
                </p>
              </div>
              <div>
                <h3 className="section-title mb-2 text-[1.0625rem]">Failed valuation requests</h3>
                {data.failed_valuations.length === 0 ? (
                  <p className="muted mb-0">None.</p>
                ) : (
                  <ul aria-label="Failed valuations" className="list-disc space-y-1 pl-5 text-[0.875rem]">
                    {data.failed_valuations.map((row) => (
                      <li key={row.created_at} className="account-text">
                        {formatDate(row.created_at)}: {words(row.outcome)} ({row.model}, {row.latency_ms} ms)
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
          <div>
            <Link href="/admin/reports?reason=ai_generated_content" className="text-link font-semibold">
              Reports about AI-generated content
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
