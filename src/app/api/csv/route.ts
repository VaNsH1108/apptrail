import { prisma } from "@/lib/db";
import { createApplication } from "@/lib/applications";
import { error, json, withUser } from "@/lib/api";
import { fromCsv, toCsv } from "@/lib/csv";

export async function GET() {
  return withUser(async (userId) => {
    const apps = await prisma.application.findMany({ where: { userId }, orderBy: [{ stage: "asc" }, { position: "asc" }] });
    const csv = toCsv(apps);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="apptrail-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  });
}

/** Import rows from a CSV file (multipart field "file", or raw text body). Always adds new cards. */
export async function POST(req: Request) {
  return withUser(async (userId) => {
    let text: string;
    const type = req.headers.get("content-type") ?? "";
    if (type.includes("multipart/form-data")) {
      const file = (await req.formData()).get("file");
      if (!(file instanceof File)) return error("No file uploaded");
      if (file.size > 2_000_000) return error("File too large (max 2 MB)");
      text = await file.text();
    } else {
      text = await req.text();
    }
    const { rows, errors } = fromCsv(text);
    if (rows.length > 2000) return error("Too many rows (max 2000)");
    await prisma.$transaction(
      async (tx) => {
        for (const r of rows) await createApplication(tx, userId, { ...r, at: r.appliedAt ?? new Date() }, "IMPORT");
      },
      { timeout: 60_000 },
    );
    return json({ imported: rows.length, errors });
  });
}
