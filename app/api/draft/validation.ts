import { hackathonConfig } from "@/hackathon.config";
import { maxLength, submissionFields, type Submission } from "../submissions/validation";

export type Draft = Partial<Pick<Submission, (typeof submissionFields)[number]>>;
export type DraftState = { id: string | null; version: number; draft: Draft | null };

export function isDraftVersion(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value < Number.MAX_SAFE_INTEGER;
}

export function parseDraft(input: unknown): Draft | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;

  const values = input as Record<string, unknown>;
  const draft: Draft = {};
  for (const field of submissionFields) {
    const value = values[field];
    if (value === undefined) continue;
    if (field === "members") {
      if (!Array.isArray(value) || value.length > hackathonConfig.maxTeamSize ||
          value.some((name) => typeof name !== "string" || name.length > maxLength.members)) return null;
      draft.members = value;
    } else {
      if (typeof value !== "string" || value.length > maxLength[field]) return null;
      draft[field] = value;
    }
  }
  return draft;
}
