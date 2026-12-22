import { classifyWithRules } from "./rules";
import type { Classification, EmailInput } from "./types";

export type { Classification, EmailInput } from "./types";

/**
 * Classify one email with the built-in rules. Runs entirely on this server:
 * email content is never sent to any outside service.
 */
export function classifyEmail(email: EmailInput): Classification {
  return classifyWithRules(email);
}
