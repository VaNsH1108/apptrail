import type { EmailCategory, Source } from "@/lib/domain";

/** An email as the classifier sees it. Lives in memory only; never persisted. */
export interface EmailInput {
  id: string;
  /** Raw From header, e.g. `"Acme Careers" <no-reply@acme.com>` */
  from: string;
  subject: string;
  /** Plain-text body (HTML already stripped) */
  body: string;
  receivedAt: Date;
}

export interface Classification {
  category: EmailCategory;
  company: string | null;
  role: string | null;
  source: Source | null;
  /** 0..1 */
  confidence: number;
  /** Sender domain, e.g. "greenhouse-mail.io" (stored; safe metadata) */
  senderDomain: string | null;
  /** Short machine-written hint for the review queue, e.g. "background check" (never email text) */
  note?: string;
}
