import { judgingGroups } from "@/hackathon.config";
import type { Group } from "./use-judging";

export function reviewFilter(value: unknown): Group | "all" | null {
  return typeof value === "string" && (value === "all" || judgingGroups.includes(value)) ? value : null;
}

export function reviewHref(path: string, filter: Group | "all" | null) {
  return filter ? `${path}?group=${filter}` : path;
}
