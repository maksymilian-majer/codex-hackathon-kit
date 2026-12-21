export const hackathonConfig = {
  name: "Codex Hackathon",
  description: "Build a working project with Codex and show what you learned.",
  branding: {
    label: "Codex",
    heroImage: "/codex.webp",
    mark: "/codex-mark.png",
    favicon: "/favicon.svg",
  },
  submissionDeadline: "2027-06-30T17:00:00Z",
  galleryOpenBeforeDeadline: false,
  maxSubmissionsPerUser: 3,
  timeZone: "UTC",
  groupCount: 2,
  finalistsPerGroup: 3,
  winnerCount: 3,
  maxTeamSize: 3,
  rules: [
    "Build with Codex.",
    "Submit one entry per project.",
    "Use sample data in public demos and reports.",
  ],
  organizerContacts: [] as { name: string; email: string }[],
  winnerPrizes: {
    common: [] as string[],
    perPlace: {} as Partial<Record<number, { amount?: string; detail?: string }>>,
  },
  criteria: [
    { label: "Working code", description: "How well does the project work from input to outcome?" },
    { label: "Impact", description: "How useful is the project to the people it serves?" },
    { label: "Originality", description: "What is distinctive about the idea or its implementation?" },
    { label: "Use of Codex", description: "How did Codex contribute to the work?" },
  ] as { label: string; description: string }[],
};

const { groupCount, finalistsPerGroup, winnerCount, maxTeamSize, submissionDeadline } = hackathonConfig;
if (!Number.isInteger(groupCount) || groupCount < 1 || groupCount > 26) {
  throw new Error("groupCount must be an integer from 1 to 26.");
}
if (![finalistsPerGroup, winnerCount, maxTeamSize].every((count) => Number.isSafeInteger(count) && count > 0) ||
    winnerCount > groupCount * finalistsPerGroup) {
  throw new Error("Use positive integers for finalistsPerGroup, winnerCount, and maxTeamSize. The possible finalist count must cover all winners.");
}
if (Number.isNaN(Date.parse(submissionDeadline)) || !/(?:Z|[+-]\d{2}:\d{2})$/u.test(submissionDeadline)) {
  throw new Error("submissionDeadline must be an ISO timestamp with an explicit UTC offset.");
}
if (typeof hackathonConfig.galleryOpenBeforeDeadline !== "boolean") {
  throw new Error("galleryOpenBeforeDeadline must be a boolean.");
}
if (!Number.isSafeInteger(hackathonConfig.maxSubmissionsPerUser) || hackathonConfig.maxSubmissionsPerUser < 1) {
  throw new Error("maxSubmissionsPerUser must be a positive integer.");
}

if (hackathonConfig.criteria.length === 0) {
  throw new Error("Provide at least one judging criterion.");
}

export type JudgeGroup = string;

export const judgingGroups: JudgeGroup[] = Array.from(
  { length: hackathonConfig.groupCount },
  (_, index) => String.fromCharCode(65 + index),
);

export function groupAt(index: number): JudgeGroup {
  return judgingGroups[index % judgingGroups.length];
}
