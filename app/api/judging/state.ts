import { hackathonConfig, judgingGroups } from "@/hackathon.config";
import { judgingRoster } from "@/app/roles";
import { listSubmissions, type AssignedSubmission } from "../submissions/store";
import { submissionsClosed } from "../submissions/validation";
import { readWinnerSelection } from "../winners/selection";
import { practiceProjects } from "./practice-projects";
import { getRound, listScorecards, type RoundState, type Scorecard } from "./store";
import { completeScorecard, type FinalistConfirmations, type JudgingPhase, type JudgingRound, type ScoreMap } from "./validation";

export function currentJudgingPhase(): JudgingPhase {
  return submissionsClosed(Date.now()) ? "actual" : "rehearsal";
}

type Judge = ReturnType<typeof judgingRoster>[number];

export function assignedScores(scores: ScoreMap, eligibleIds: string[]): ScoreMap {
  return Object.fromEntries(eligibleIds.filter((id) => Object.hasOwn(scores, id)).map((id) => [id, scores[id]]));
}

async function loadRound(state: RoundState, round: JudgingRound, entries: AssignedSubmission[], roster: Judge[]) {
  const finalists = new Set(state.finalistIds ?? []);
  const projects = round === 1 ? entries : entries.filter(({ id }) => finalists.has(id));
  const assignments = new Map(roster.map(({ email, group }) => [
    email,
    projects.filter((project) => round === 2 || project.group === group).map(({ id }) => id),
  ]));
  const judges = roster.filter(({ email }) => (assignments.get(email)?.length ?? 0) > 0).map(({ email }) => email);
  const scorecards = await listScorecards(state, round, roster.map(({ email }) => email));
  const finalized = scorecards.filter((card) =>
    card.finalized && completeScorecard(card.scores, assignments.get(card.judgeEmail) ?? [], round),
  );
  const submitted = finalized.filter(({ judgeEmail }) => judges.includes(judgeEmail)).length;
  const missingGroupJudge = projects.some(({ group }) => !roster.some((judge) => round === 2 || judge.group === group));
  const complete = judges.length > 0 && submitted === judges.length && !missingGroupJudge;
  return { round, projects, assignments, judges, scorecards, finalized, submitted, complete };
}

type LoadedRound = Awaited<ReturnType<typeof loadRound>>;

type ProjectTotal = { id: string; score: number | null; judgeCount: number };

function projectTotal(id: string, round: LoadedRound): ProjectTotal {
  const rated = round.finalized.flatMap(({ scores, judgeEmail }: Scorecard) =>
    round.assignments.get(judgeEmail)?.includes(id) && scores[id] ? [scores[id]] : [],
  );
  return {
    id,
    score: rated.length ? rated.flat().reduce<number>((total, stars) => total + (stars ?? 0), 0) : null,
    judgeCount: rated.length,
  };
}

function ratings(round: LoadedRound) {
  const groups: Record<string, ProjectTotal[]> = Object.fromEntries(judgingGroups.map((group) => [group, []]));
  for (const { id, group } of round.projects) {
    groups[group].push(projectTotal(id, round));
  }
  for (const projects of Object.values(groups)) {
    projects.sort((left, right) => (right.score ?? -1) - (left.score ?? -1));
  }
  return groups;
}

export async function readJudging(phase: JudgingPhase) {
  const [state, entries] = await Promise.all([getRound(phase), phase === "rehearsal" ? practiceProjects : listSubmissions()]);
  const roster = judgingRoster();
  const confirmations = state.finalistConfirmations ?? {};
  const activeGroups = judgingGroups.filter((group) => entries.some((entry) => entry.group === group));
  const current = await loadRound(state, state.finalistIds ? 2 : 1, entries, roster);
  return { state, entries, roster, current, confirmations, activeGroups };
}

type Judging = Awaited<ReturnType<typeof readJudging>>;

export function judgingResponse(data: Judging, email: string, organizer: boolean) {
  const { state, roster, current, confirmations, activeGroups } = data;
  const eligibleIds = current.assignments.get(email) ?? [];
  const own = current.scorecards.find(({ judgeEmail }) => judgeEmail === email);
  const finalized = current.finalized.some(({ judgeEmail }) => judgeEmail === email);
  const projectIds = new Set(data.entries.map(({ id }) => id));
  const visibleConfirmation = (claim: FinalistConfirmations[string]) =>
    organizer && claim ? { ids: claim.ids.filter((id) => projectIds.has(id)), confirmedByMe: claim.organizerEmail === email } : null;
  const practiceWinners = organizer && state.phase === "rehearsal" && current.round === 2 &&
    current.complete && current.projects.length >= hackathonConfig.winnerCount ? readWinnerSelection(state.practiceWinnerIds) : null;

  return {
    phase: state.phase,
    round: current.round,
    version: state.version,
    group: roster.find((judge) => judge.email === email)?.group ?? null,
    canRate: eligibleIds.length > 0,
    canSubmit: eligibleIds.length > 0,
    eligibleIds,
    activeGroups,
    finalistIds: current.round === 2 ? state.finalistIds?.filter((id) => projectIds.has(id)) ?? [] : null,
    confirmations: Object.fromEntries(activeGroups.map((group) => [group, visibleConfirmation(confirmations[group])])),
    scores: assignedScores(own?.scores ?? {}, eligibleIds),
    saveOrder: own?.saveOrder ?? 0,
    finalized,
    submitted: current.submitted,
    total: current.judges.length,
    complete: current.complete,
    rankings: finalized || (organizer && current.complete) ? ratings(current) : null,
    practiceWinnerIds: practiceWinners?.ids ?? null,
    practiceWinnersRanked: practiceWinners?.ranked ?? false,
    canPublish: organizer && state.phase === "actual" && current.round === 2 &&
      current.complete && current.projects.length >= hackathonConfig.winnerCount,
  };
}

export async function officialScoresForExport(email: string): Promise<{
  roundOne: Record<string, number>;
  finalRound: Record<string, number>;
}> {
  if (!submissionsClosed(Date.now())) return { roundOne: {}, finalRound: {} };
  const data = await readJudging("actual");
  const first = data.current.round === 1 ? data.current : await loadRound(data.state, 1, data.entries, data.roster);
  const asScores = (round: LoadedRound): Record<string, number> => {
    if (!round.complete && !round.finalized.some(({ judgeEmail }) => judgeEmail === email)) return {};
    const ranked = ratings(round);
    return Object.fromEntries(Object.values(ranked).flat().flatMap(({ id, score }) =>
      score === null ? [] : [[id, score]],
    ));
  };
  return { roundOne: asScores(first), finalRound: data.current.round === 2 ? asScores(data.current) : {} };
}
