import { redirect } from "next/navigation";
import { getUserId, demoLoginEnabled } from "@/lib/auth";
import { SignInButtons } from "@/components/SignInButtons";
import { ScopeExplainer } from "@/components/ScopeExplainer";

export default async function Home() {
  if (await getUserId()) redirect("/board");
  const google = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-4xl font-bold tracking-tight">AppTrail</h1>
      <p className="mt-3 text-lg text-slate-600">
        A Kanban board for your job search that updates itself from Gmail: confirmations, assessments, interviews, offers and rejections land on the
        right card, and anything uncertain waits for you in a review queue.
      </p>
      <div className="mt-8">
        <SignInButtons google={google} demo={demoLoginEnabled} />
      </div>
      <section className="card mt-12 p-6">
        <h2 className="mb-4 text-lg font-semibold">Privacy and permissions</h2>
        <ScopeExplainer />
      </section>
    </main>
  );
}
