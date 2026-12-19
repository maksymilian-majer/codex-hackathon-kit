import type { AssignedSubmission } from "../submissions/store";
import { legacyFields, submissionFields } from "../submissions/validation";

function escapeCell(value: string): string {
  const safe = /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/u.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function exportCsv(entries: (AssignedSubmission & { round1Total?: number; finalRoundTotal?: number })[]): string {
  const columns = ["id", "createdAt", ...submissionFields, ...legacyFields, "group", "round1Total", "finalRoundTotal"] as const;
  const rows = entries.map((entry) => columns.map((field) => {
    const value = entry[field];
    return escapeCell(Array.isArray(value) ? value.join("; ") : String(value ?? ""));
  }).join(","));
  return [columns.join(","), ...rows].join("\r\n") + "\r\n";
}
