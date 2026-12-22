import { prisma } from "@/lib/db";
import { GMAIL_SCOPE } from "@/lib/auth";
import { htmlToText } from "@/lib/email-text";
import type { EmailInput } from "@/lib/classifier/types";

const GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me";

export class GmailNotConnectedError extends Error {
  constructor(msg = "Gmail is not connected. Sign in with Google to grant read-only access.") {
    super(msg);
  }
}

/** Get a valid Google access token for the user, refreshing it if needed. */
export async function getAccessToken(userId: string): Promise<string> {
  const account = await prisma.account.findFirst({ where: { userId, provider: "google" } });
  if (!account?.access_token) throw new GmailNotConnectedError();
  if (account.scope && !account.scope.includes(GMAIL_SCOPE)) {
    throw new GmailNotConnectedError("Gmail read-only access was not granted. Sign in again and allow it.");
  }

  const expiresAtMs = (account.expires_at ?? 0) * 1000;
  if (expiresAtMs > Date.now() + 60_000) return account.access_token;
  if (!account.refresh_token) throw new GmailNotConnectedError("Google session expired. Please sign in again.");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      grant_type: "refresh_token",
      refresh_token: account.refresh_token,
    }),
  });
  const data = (await res.json()) as { access_token?: string; expires_in?: number; refresh_token?: string; error?: string };
  if (!res.ok || !data.access_token) {
    throw new GmailNotConnectedError(`Could not refresh Google token (${data.error ?? res.status}). Please sign in again.`);
  }
  await prisma.account.update({
    where: { id: account.id },
    data: {
      access_token: data.access_token,
      expires_at: Math.floor(Date.now() / 1000) + (data.expires_in ?? 3600),
      ...(data.refresh_token ? { refresh_token: data.refresh_token } : {}),
    },
  });
  return data.access_token;
}

async function gmailGet<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${GMAIL_API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) throw new GmailNotConnectedError("Google rejected the token. Please sign in again.");
  if (!res.ok) throw new Error(`Gmail API ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

/**
 * Gmail search query that pre-filters to likely job mail, so we fetch far fewer messages.
 * Classification still decides; this only narrows the candidate set.
 */
export function buildQuery(days: number): string {
  const terms = [
    "application",
    "applying",
    "applied",
    "interview",
    "assessment",
    "offer",
    "candidate",
    "candidacy",
    "position",
    "hackerrank",
    "codility",
    "recruiting",
    "unfortunately",
  ];
  return `newer_than:${days}d -in:chats -in:sent -category:promotions (${terms.join(" OR ")})`;
}

/** List message ids matching the query (newest first), up to `max`. */
export async function listMessageIds(token: string, query: string, max = 200): Promise<string[]> {
  const ids: string[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({ q: query, maxResults: String(Math.min(100, max - ids.length)) });
    if (pageToken) params.set("pageToken", pageToken);
    const page = await gmailGet<{ messages?: { id: string }[]; nextPageToken?: string }>(token, `/messages?${params}`);
    for (const m of page.messages ?? []) ids.push(m.id);
    pageToken = page.nextPageToken;
  } while (pageToken && ids.length < max);
  return ids;
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}
interface GmailMessage {
  id: string;
  internalDate?: string;
  payload?: GmailPart & { headers?: { name: string; value: string }[] };
}

function decodeB64Url(data: string): string {
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

function findPart(part: GmailPart | undefined, mime: string): string | null {
  if (!part) return null;
  if (part.mimeType === mime && part.body?.data) return decodeB64Url(part.body.data);
  for (const p of part.parts ?? []) {
    const found = findPart(p, mime);
    if (found) return found;
  }
  return null;
}

/** Fetch one message and turn it into classifier input. The result is never persisted. */
export async function fetchEmail(token: string, id: string): Promise<EmailInput> {
  const msg = await gmailGet<GmailMessage>(token, `/messages/${id}?format=full`);
  const headers = msg.payload?.headers ?? [];
  const header = (name: string) => headers.find((h) => h.name.toLowerCase() === name)?.value ?? "";
  const plain = findPart(msg.payload, "text/plain");
  const html = plain ? null : findPart(msg.payload, "text/html");
  return {
    id: msg.id,
    from: header("from"),
    subject: header("subject"),
    body: plain ?? (html ? htmlToText(html) : ""),
    receivedAt: new Date(Number(msg.internalDate ?? Date.now())),
  };
}

export function gmailLink(messageId: string): string {
  return `https://mail.google.com/mail/u/0/#all/${messageId}`;
}
