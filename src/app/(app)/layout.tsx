import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SignOutButton } from "@/components/SignInButtons";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const userId = await getUserId();
  if (!userId) redirect("/");
  const pending = await prisma.emailRecord.count({ where: { userId, status: "PENDING_REVIEW" } });
  const links = [
    { href: "/board", label: "Board" },
    { href: "/review", label: "Review", badge: pending },
    { href: "/analytics", label: "Analytics" },
    { href: "/settings", label: "Settings" },
  ];
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <nav className="mx-auto flex max-w-[1600px] items-center gap-6 px-4 py-3">
          <Link href="/board" className="text-lg font-bold">
            AppTrail
          </Link>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
              {l.label}
              {l.badge ? <span className="rounded-full bg-amber-500 px-1.5 text-xs font-semibold text-white">{l.badge}</span> : null}
            </Link>
          ))}
          <div className="ml-auto">
            <SignOutButton />
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-[1600px] px-4 py-6">{children}</main>
    </div>
  );
}
