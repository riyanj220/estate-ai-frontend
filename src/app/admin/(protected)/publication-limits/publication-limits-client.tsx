"use client";

import { useState } from "react";
import { useFormFeedback } from "@/lib/forms/use-form-feedback";
import { PolicySection } from "./policy-section";
import type { AccountType } from "./quota-api";
import { UsageSection } from "./usage-section";

/** Publication limits (Story 2.20): the page only shows what the server answers and sends the new number back. */
export function PublicationLimits() {
  const { announcement, announce, resetAnnouncement } = useFormFeedback();
  // Limits saved on this page, so the loaded usage rows show them without throwing the loaded pages away.
  const [saved, setSaved] = useState<Partial<Record<AccountType, number>>>({});

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-5">
        <p className="eyebrow mb-2">Quotas</p>
        <h1 className="page-title mb-2">Publication limits</h1>
        <p className="muted mb-0">How many publications each account may use in a calendar month.</p>
      </header>
      {/* The one live region of this page. */}
      <p role="status" aria-live="polite" className={announcement ? "rounded-xl bg-accent-soft p-4 font-semibold text-accent" : "sr-only"} data-testid="quota-status">
        {announcement}
      </p>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <PolicySection
          announce={announce}
          resetAnnouncement={resetAnnouncement}
          onSaved={(accountType, limit) => setSaved((prev) => ({ ...prev, [accountType]: limit }))}
        />
        <UsageSection saved={saved} announce={announce} />
      </div>
    </div>
  );
}
