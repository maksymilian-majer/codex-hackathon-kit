import { env } from "cloudflare:workers";
import { groupAt, type JudgeGroup } from "@/hackathon.config";

export type { JudgeGroup } from "@/hackathon.config";

type Role = "organizer" | "judge" | "participant";

function normalize(email: string): string {
  return email.trim().toLowerCase();
}

function emails(value: string | undefined): string[] {
  return [...new Set((value ?? "").split(",").map(normalize).filter(Boolean))];
}

export function roleFor(email: string): Role {
  const identity = normalize(email);
  if (emails(env.ORGANIZER_EMAILS).includes(identity)) return "organizer";
  return canJudge(identity) ? "judge" : "participant";
}

export function judgeGroupFor(email: string): JudgeGroup | null {
  const identity = normalize(email);
  if (emails(env.ORGANIZER_EMAILS).includes(identity)) return null;
  return judgingRoster().find((judge) => judge.email === identity)?.group ?? null;
}

export function canJudge(email: string): boolean {
  return emails(env.JUDGE_EMAILS).includes(normalize(email));
}

export function judgingRoster() {
  return emails(env.JUDGE_EMAILS).map((email, index) => ({ email, group: groupAt(index) }));
}
