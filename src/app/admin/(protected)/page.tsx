import type { Metadata } from "next";
import { STATE_LABELS } from "@/lib/account/account";
import { requireAdmin } from "@/lib/auth/current-account";
import { Dashboard } from "./dashboard-client";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminDashboardPage() {
  // Guarded here as well as in the layout: a layout is not re-run on every client navigation, a page is.
  const result = await requireAdmin();
  if (result.kind === "unavailable") return null; // the layout shows the unavailable state
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="eyebrow mb-2">Platform operations</p>
          <h1 className="page-title mb-0">Administration</h1>
        </div>
        <p className="rounded-full border border-accent/20 bg-accent-soft px-3.5 py-1 text-[0.8125rem] font-semibold text-accent" data-testid="admin-state">
          Administrator account state: {STATE_LABELS[result.admin.state] ?? result.admin.state}
        </p>
      </header>
      <Dashboard />
    </div>
  );
}
