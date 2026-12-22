import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { Board } from "@/components/Board";
import { SyncButton } from "@/components/SyncButton";
import { toBoardApp } from "@/lib/serialize";

export default async function BoardPage() {
  const userId = (await getUserId())!;
  const [apps, google] = await Promise.all([
    prisma.application.findMany({ where: { userId }, orderBy: [{ stage: "asc" }, { position: "asc" }] }),
    prisma.account.findFirst({ where: { userId, provider: "google", refresh_token: { not: null } }, select: { id: true } }),
  ]);
  return (
    <>
      {google && (
        <div className="mb-2 flex justify-end">
          <SyncButton />
        </div>
      )}
      <Board initial={apps.map(toBoardApp)} />
    </>
  );
}
