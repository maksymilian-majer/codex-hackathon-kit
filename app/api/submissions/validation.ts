import { hackathonConfig } from "../../../hackathon.config.ts";
import { parsePromptOutcome } from "./prompt-outcome.js";

export const SUBMISSION_CUTOFF = hackathonConfig.submissionDeadline;

export function submissionsClosed(now = Date.now()): boolean {
  return now >= Date.parse(SUBMISSION_CUTOFF);
}

const commonFields = [
  "project",
  "members",
  "email",
  "demo",
  "repo",
  "problem",
  "impact",
  "original",
  "codex",
] as const;
export const legacyFields = ["readiness", "testing", "data"] as const;
const previousSubmissionFields = [...commonFields, "promptOutcome", "live", "additionalLinks", "socialPosts"] as const;
export const submissionFields = [...previousSubmissionFields, "conversationUrl"] as const;
const legacySubmissionFields = [...commonFields, ...legacyFields, "live"] as const;

type CommonTextField = Exclude<(typeof commonFields)[number], "members"> | "live";
type LegacyField = (typeof legacyFields)[number];
type LinkField = "additionalLinks" | "socialPosts";
type CommonSubmission = Record<CommonTextField, string> & {
  members: string[];
};

type OutcomeSubmission = CommonSubmission & { promptOutcome: string } &
  Partial<Record<LinkField, string>> & Partial<Record<LegacyField, never>>;
export type Submission = OutcomeSubmission & { conversationUrl: string };
type PreviousSubmission = OutcomeSubmission & { conversationUrl?: never };
type LegacySubmission = CommonSubmission & Record<LegacyField, string> &
  Partial<Record<LinkField | "promptOutcome" | "conversationUrl", never>>;
export type SavedSubmission = Submission | PreviousSubmission | LegacySubmission;
export type SubmissionEntry = SavedSubmission & { id: string; createdAt: string };

export const submissionBodyLimit = 640 * 1024;
export const maxLength: Record<keyof SavedSubmission, number> = {
  project: 180,
  members: 120,
  email: 254,
  demo: 2048,
  repo: 2048,
  problem: 6000,
  impact: 6000,
  original: 6000,
  codex: 6000,
  promptOutcome: 50000,
  readiness: 32,
  testing: 6000,
  data: 6000,
  live: 2048,
  additionalLinks: 8000,
  socialPosts: 8000,
  conversationUrl: 2048,
};

export function projectKey(project: string): string {
  return project.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
}

function isWebUrl(value: string, httpsOnly = false): boolean {
  if (!/^https?:\/\/[^/\\\s]/i.test(value)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname) &&
      (url.protocol === "https:" || (!httpsOnly && url.protocol === "http:")) &&
      !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isPublicConversationUrl(value: string): boolean {
  const link = value.trim();
  if (link.length > maxLength.conversationUrl || /[^!-~]/.test(link) || link.includes("\\")) return false;
  const authority = /^https:\/\/chatgpt\.com(?=\/)/i.exec(link);
  if (!authority) return false;
  const [path] = link.slice(authority[0].length).split(/[?#]/, 1);
  if (/^\/s\/cx_[0-9a-fA-F]{32}\/?$/.test(path)) return true;
  return /^\/share\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/?$/i.test(path) && path.startsWith("/share/");
}

export function parseSubmission(input: unknown, allowStoredFormat = false): SavedSubmission | string {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "Invalid submission.";
  }

  const values = input as Record<string, unknown>;
  const fields: Partial<Record<Exclude<keyof SavedSubmission, "members">, string>> = {};
  const previous = allowStoredFormat && !("conversationUrl" in values);
  const legacy = previous && !("promptOutcome" in values);
  const fieldOrder = legacy ? legacySubmissionFields : previous ? previousSubmissionFields : submissionFields;

  for (const field of fieldOrder) {
    if (field === "members") continue;
    const value = values[field];
    if (field === "conversationUrl" && (typeof value !== "string" || !isPublicConversationUrl(value))) {
      return "Enter a public Codex or ChatGPT conversation share URL.";
    }
    if (field === "promptOutcome" && (typeof value !== "string" || !value.trim())) {
      return "Paste the technical report with Project summary and Working code sections.";
    }
    if (field === "additionalLinks" || field === "socialPosts") {
      if (value === undefined) continue;
      const label = field === "additionalLinks" ? "Additional links" : "Social media posts";
      if (typeof value !== "string" || value.length > maxLength[field]) {
        return `Keep ${label.toLowerCase()} to ${maxLength[field]} characters or fewer.`;
      }
      const links = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      if (links.some((link) => link.length > maxLength.live || /\s/.test(link) || !isWebUrl(link, true))) {
        return `${label} must contain one HTTPS URL per line.`;
      }
      if (links.length) fields[field] = links.join("\n");
      continue;
    }
    const optionalUrl = field === "repo" || field === "live";
    if (optionalUrl && value === undefined) {
      fields[field] = "";
      continue;
    }
    if (typeof value !== "string" || (!optionalUrl && !value.trim())) {
      return `Provide a value for ${field}.`;
    }
    const stored = field === "promptOutcome" ? value : value.trim();
    if (stored.length > maxLength[field]) {
      return `Keep ${field} to ${maxLength[field]} characters or fewer.`;
    }
    if (field === "promptOutcome" && !allowStoredFormat) {
      const report = parsePromptOutcome(stored);
      if (!report.ok) return report.errors.join(" ");
    }
    fields[field] = stored;
  }

  const members: unknown[] | undefined = Array.isArray(values.members) ? values.members : undefined;
  if (!members || members.length < 1 || members.length > hackathonConfig.maxTeamSize ||
      members.some((name) => typeof name !== "string" || !name.trim())) {
    return `Enter between 1 and ${hackathonConfig.maxTeamSize} team member names.`;
  }
  const names = (members as string[]).map((name) => name.trim());
  if (names.some((name) => name.length > maxLength.members)) {
    return `Keep each team member name to ${maxLength.members} characters or fewer.`;
  }

  // Every text field in the chosen format has been validated in storage order.
  const text = fields as Omit<SavedSubmission, "members">;
  if (!legacy && projectKey(text.project).includes("\0")) return "Enter a valid project name.";
  if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(text.email)) {
    return "Enter a valid contact email address.";
  }
  if (!isWebUrl(text.demo, true)) return "Enter an HTTPS demo URL.";
  if (text.repo && !isWebUrl(text.repo)) return "Enter an HTTP or HTTPS repository or artifact URL.";
  if (text.live && !isWebUrl(text.live, true)) return "Enter an HTTPS live deployment URL.";
  if (legacy && !["Prototype", "Pilot-ready", "Deployment-ready"].includes(text.readiness ?? "")) {
    return "Choose a readiness level.";
  }

  return { ...text, members: names } as SavedSubmission;
}
