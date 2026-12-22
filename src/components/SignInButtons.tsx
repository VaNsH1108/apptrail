"use client";

import { signIn } from "next-auth/react";

export function SignInButtons({ google, demo }: { google: boolean; demo: boolean }) {
  return (
    <div className="space-y-3">
    <div className="flex flex-col gap-2 sm:flex-row">
      {google && (
        <button className="btn-primary px-4 py-2" onClick={() => signIn("google", { callbackUrl: "/board" })}>
          Sign in with Google
        </button>
      )}
      {demo && (
        <button className="btn-secondary px-4 py-2" onClick={() => signIn("demo", { callbackUrl: "/board" })}>
          Try the demo account
        </button>
      )}
      {!google && !demo && (
        <p className="text-sm text-red-700">No sign-in method is configured. Set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET (or ENABLE_DEMO_LOGIN=true in development).</p>
      )}
    </div>
    {google && (
      <p className="max-w-xl text-xs text-slate-500">
        AppTrail hasn&apos;t been through Google&apos;s app review yet, so Google will show{" "}
        <em>&ldquo;Google hasn&apos;t verified this app&rdquo;</em>. To continue, click <strong>Advanced</strong>, then{" "}
        <strong>Go to AppTrail</strong>. Access is read-only: AppTrail can&apos;t send, delete or change any email, and you can
        disconnect at any time in Settings.
      </p>
    )}
    </div>
  );
}

export function SignOutButton() {
  return (
    <button className="text-sm text-slate-500 hover:text-slate-900" onClick={() => import("next-auth/react").then((m) => m.signOut({ callbackUrl: "/" }))}>
      Sign out
    </button>
  );
}
