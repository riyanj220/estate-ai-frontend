import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { checkAccount } from "@/lib/auth/current-account";
import { safeNext } from "@/lib/auth/next-target";
import { SignInForm } from "./sign-in-form";

// Accounts of the backend's `./app seed demo`, filled in so that a visitor can try the site. Off unless SAMPLE_SIGN_IN=1.
const SAMPLE_ACCOUNTS = [
  { label: "Individual", email: "user1@sample.estate-ai.invalid", password: "user1user1" },
  { label: "Agency", email: "user4@sample.estate-ai.invalid", password: "user4user4" },
];

export const metadata: Metadata = { title: "Sign in | EstateAI", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  // Someone who is already signed in has nothing to do here. A failed check just shows the form.
  const { next } = await searchParams;
  const target = safeNext(next);
  const check = await checkAccount();
  if (check.kind === "signed_in") redirect(target);
  const samples = process.env.SAMPLE_SIGN_IN === "1" ? SAMPLE_ACCOUNTS : [];
  return (
    <>
      <h1 className="page-title">Sign in</h1>
      <p className="muted">Use the email address and password of your account.</p>
      <SignInForm target={target} samples={samples} />
    </>
  );
}
