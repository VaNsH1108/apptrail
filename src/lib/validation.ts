import { z } from "zod";
import { SOURCES, STAGES } from "@/lib/domain";

const optionalText = z.string().trim().max(2000).optional().nullable();

export const ApplicationInput = z.object({
  company: z.string().trim().min(1, "Company is required").max(120),
  role: z.string().trim().max(160).optional().default(""),
  stage: z.enum(STAGES).optional(),
  source: z.enum(SOURCES).optional(),
  url: z.string().trim().max(500).optional().nullable(),
  location: z.string().trim().max(120).optional().nullable(),
  notes: optionalText,
  appliedAt: z.coerce.date().optional().nullable(),
});

export const ApplicationPatch = ApplicationInput.partial();

export const MoveInput = z.object({
  id: z.string(),
  stage: z.enum(STAGES),
  /** Card ids of the destination column in their new order (including the moved card) */
  orderedIds: z.array(z.string()).max(1000),
});

export const ReviewAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("dismiss"), ignoreSender: z.boolean().optional() }),
  z.object({
    action: z.literal("accept"),
    /** Existing card to update; omit to create a new card */
    applicationId: z.string().optional().nullable(),
    company: z.string().trim().max(120).optional(),
    role: z.string().trim().max(160).optional(),
    stage: z.enum(STAGES),
    source: z.enum(SOURCES).optional(),
  }),
]);
