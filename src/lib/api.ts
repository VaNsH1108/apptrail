import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth";

export function json(data: unknown, init?: number | ResponseInit) {
  return NextResponse.json(data, typeof init === "number" ? { status: init } : init);
}

export function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Run a handler with the signed-in user's id, or return 401. */
export async function withUser(fn: (userId: string) => Promise<Response>): Promise<Response> {
  const userId = await getUserId();
  if (!userId) return error("Not signed in", 401);
  try {
    return await fn(userId);
  } catch (err) {
    console.error(err);
    return error(err instanceof Error ? err.message : "Server error", 500);
  }
}
