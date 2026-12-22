import type { Application } from "@prisma/client";
import type { BoardApp } from "@/components/ApplicationForm";

export function toBoardApp(a: Application): BoardApp {
  return {
    id: a.id,
    company: a.company,
    role: a.role,
    stage: a.stage,
    source: a.source,
    url: a.url,
    location: a.location,
    notes: a.notes,
    appliedAt: a.appliedAt?.toISOString() ?? null,
    lastActivityAt: a.lastActivityAt.toISOString(),
  };
}
