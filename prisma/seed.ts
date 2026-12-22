// Seeds the demo account with sample applications so the board and analytics have data.
// Usage: npm run db:seed
import { PrismaClient } from "@prisma/client";
import { createApplication, changeStage } from "../src/lib/applications";
import type { Source, Stage } from "../src/lib/domain";

// Load .env when present (Node 20.12+); in CI/hosting the variables come from the environment.
try {
  process.loadEnvFile();
} catch {}

const prisma = new PrismaClient();
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

const SAMPLES: { company: string; role: string; source: Source; applied: number; path: [Stage, number][] }[] = [
  { company: "Brightloop", role: "Senior Frontend Engineer", source: "LINKEDIN", applied: 40, path: [["ASSESSMENT", 34], ["INTERVIEW", 25]] },
  { company: "Quillstack", role: "Backend Developer", source: "LINKEDIN", applied: 38, path: [["REJECTED", 30]] },
  { company: "Tarnwell Analytics", role: "Data Analyst", source: "NAUKRI", applied: 33, path: [["REJECTED", 20]] },
  { company: "Fernwave", role: "Software Engineer Intern", source: "REFERRAL", applied: 30, path: [["ASSESSMENT", 26], ["INTERVIEW", 18], ["OFFER", 6]] },
  { company: "Orbitly", role: "Platform Engineer", source: "COMPANY_SITE", applied: 21, path: [["ASSESSMENT", 15]] },
  { company: "Lumenforge", role: "ML Engineer", source: "REFERRAL", applied: 14, path: [["INTERVIEW", 9]] },
  { company: "Kestrel Bank", role: "Risk Analyst", source: "NAUKRI", applied: 10, path: [] },
  { company: "Pebblepath", role: "Full Stack Developer", source: "LINKEDIN", applied: 6, path: [] },
  { company: "Northwind Robotics", role: "Embedded Engineer", source: "LINKEDIN", applied: 3, path: [] },
];

async function main() {
  const user = await prisma.user.upsert({
    where: { email: "demo@apptrail.local" },
    update: {},
    create: { email: "demo@apptrail.local", name: "Demo User" },
  });
  await prisma.application.deleteMany({ where: { userId: user.id } });

  for (const s of SAMPLES) {
    const app = await createApplication(prisma, user.id, { company: s.company, role: s.role, source: s.source, stage: "APPLIED", at: daysAgo(s.applied) }, "MANUAL");
    for (const [stage, ago] of s.path) await changeStage(prisma, user.id, app.id, stage, "EMAIL", daysAgo(ago));
  }
  await createApplication(prisma, user.id, { company: "Zephyr Labs", role: "Product Engineer", source: "OTHER", stage: "WISHLIST" }, "MANUAL");
  console.log(`Seeded ${SAMPLES.length + 1} applications for demo@apptrail.local`);
}

main().finally(() => prisma.$disconnect());
