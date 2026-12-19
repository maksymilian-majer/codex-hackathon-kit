import { hackathonConfig, type JudgeGroup } from "../../../hackathon.config.ts";

export type JudgingPhase = "rehearsal" | "actual";
export type JudgingRound = 1 | 2;
export type StoredJudgingRound = JudgingRound | 3;
export type FinalistConfirmation = { ids: string[]; organizerEmail: string };
export type FinalistConfirmations = Partial<Record<JudgeGroup, FinalistConfirmation>>;
export type Rating = [number | null, number | null, number | null, number | null];
export type ScoreMap = Record<string, Rating | number>;
export type StoredScores = ScoreMap | { saveOrder: number; scores: ScoreMap };

export function scorecardValues(stored: StoredScores): { saveOrder: number; scores: ScoreMap } {
  if ("saveOrder" in stored && typeof stored.saveOrder === "number" && "scores" in stored) {
    return { saveOrder: stored.saveOrder, scores: stored.scores as ScoreMap };
  }
  return { saveOrder: 0, scores: stored as ScoreMap };
}

function isStar(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}

export function readScores(input: unknown, eligibleIds: string[], round: JudgingRound = 1): ScoreMap | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const values = input as Record<string, unknown>;
  const eligible = new Set(eligibleIds);
  if (Object.keys(values).some((id) => !eligible.has(id))) return null;

  const scores: ScoreMap = {};
  for (const id of eligibleIds) {
    if (!Object.hasOwn(values, id)) continue;
    const value = values[id];
    if (round === 2) {
      if (!isStar(value)) return null;
      scores[id] = value;
    } else {
      if (!Array.isArray(value) || value.length !== hackathonConfig.criteria.length || value.some((score) => score !== null && !isStar(score))) return null;
      scores[id] = value as Rating;
    }
  }
  return scores;
}

export function completeScorecard(scores: ScoreMap, eligibleIds: string[], round: JudgingRound = 1): boolean {
  return eligibleIds.every((id) => {
    const score = scores[id];
    return round === 2 ? isStar(score) : Array.isArray(score) && score.length === hackathonConfig.criteria.length && score.every(isStar);
  });
}

export function confirmGroup(
  previous: FinalistConfirmations,
  entries: { group: JudgeGroup }[],
  activeGroups: JudgeGroup[],
  group: JudgeGroup,
  confirmation: FinalistConfirmation,
) {
  const confirmations = { ...previous, [group]: confirmation };
  const pending = activeGroups.filter((key) => !confirmations[key]);
  const confirmed = activeGroups.flatMap((key) => confirmations[key] ?? []);
  const finalistIds = confirmed.flatMap(({ ids }) => ids);
  const remainingCapacity = pending.reduce((total, key) =>
    total + Math.min(hackathonConfig.finalistsPerGroup, entries.filter((entry) => entry.group === key).length), 0);
  if (finalistIds.length + remainingCapacity < hackathonConfig.winnerCount) {
    return { error: `Choose enough finalists for ${hackathonConfig.winnerCount} winners.`, status: 400 } as const;
  }
  if (!pending.length && activeGroups.length > 1 && new Set(confirmed.map(({ organizerEmail }) => organizerEmail)).size < 2) {
    return { error: "A second organizer must confirm at least one group.", status: 409 } as const;
  }
  return { confirmations, finalistIds: pending.length ? null : finalistIds };
}
