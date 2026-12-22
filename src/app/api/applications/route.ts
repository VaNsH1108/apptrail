import { prisma } from "@/lib/db";
import { createApplication } from "@/lib/applications";
import { error, json, withUser } from "@/lib/api";
import { ApplicationInput } from "@/lib/validation";

export async function GET() {
  return withUser(async (userId) => {
    const apps = await prisma.application.findMany({ where: { userId }, orderBy: [{ stage: "asc" }, { position: "asc" }] });
    return json(apps);
  });
}

export async function POST(req: Request) {
  return withUser(async (userId) => {
    const parsed = ApplicationInput.safeParse(await req.json());
    if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Invalid input");
    const app = await prisma.$transaction((tx) => createApplication(tx, userId, parsed.data, "MANUAL"));
    return json(app, 201);
  });
}
