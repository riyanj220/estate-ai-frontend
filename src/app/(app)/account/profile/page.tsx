import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { requireAccount } from "@/lib/auth/current-account";
import { AgencyProfileClient } from "./agency-profile-client";
import { ProfileClient } from "./profile-client";

export const metadata: Metadata = { title: "Profile | EstateAI", robots: { index: false, follow: false } };

/** Stories 10.1 and 10.9: reachable by every Individual and Agency account, Suspended ones included. */
function AccountHelpLinks() {
  return (
    <div className="app-wide mt-8 flex flex-wrap items-center justify-between gap-4 rounded-large border border-line bg-surface px-6 py-4 text-[0.9375rem]">
      <span className="font-medium text-muted">Need assistance or want to close your account?</span>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Link href="/account/support" className="text-link font-semibold">
          Contact support
        </Link>
        <Link href="/account/closure" className="text-link font-semibold text-error">
          Close account
        </Link>
      </div>
    </div>
  );
}

export default async function ProfilePage() {
  const result = await requireAccount();
  if (result.kind === "unavailable") return null; // the layout shows the unavailable state
  const type = result.account.account_type;
  // One route, two bodies: the page decides by the session's account type. Admins (and any unknown type) get a polite note.
  if (type === "individual") {
    return (
      <>
        <PageHeader title="Profile" eyebrow="Your account">
          How you appear on EstateAI, and how you sign in.
        </PageHeader>
        <ProfileClient />
        <AccountHelpLinks />
      </>
    );
  }
  if (type === "agency") {
    return (
      <>
        <PageHeader title="Business profile" eyebrow="Your agency">
          What buyers see about your agency, and how you sign in.
        </PageHeader>
        <AgencyProfileClient />
        <AccountHelpLinks />
      </>
    );
  }
  return (
    <>
      <h1 className="page-title">Profile</h1>
      <p className="card" data-testid="profile-unavailable">
        Profile editing is available for individual and agency accounts.
      </p>
    </>
  );
}
