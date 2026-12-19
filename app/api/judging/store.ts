import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { judgingRounds, judgingScorecards } from "@/db/schema";
import { scorecardValues, type FinalistConfirmations, type JudgingPhase, type JudgingRound, type ScoreMap, type StoredJudgingRound, type StoredScores } from "./validation";

export type RoundState = typeof judgingRounds.$inferSelect;
type StoredScorecard = typeof judgingScorecards.$inferSelect;
export type Scorecard = Omit<StoredScorecard, "scores"> & ReturnType<typeof scorecardValues> & {
  storedScores: StoredScores;
};

export async function getRound(phase: JudgingPhase): Promise<RoundState> {
  const [state] = await getDb().select().from(judgingRounds).where(eq(judgingRounds.phase, phase));
  return state ?? { phase, version: 0, finalistIds: null, finalistConfirmations: null, practiceWinnerIds: null };
}

function storedRound(round: JudgingRound): StoredJudgingRound {
  // Round 2 previously stored four criteria. Its single-score cards use a separate key.
  return round === 2 ? 3 : 1;
}

export async function listScorecards(state: RoundState, round: JudgingRound, judges: string[]): Promise<Scorecard[]> {
  const roster = new Set(judges);
  const rows = await getDb().select().from(judgingScorecards).where(and(
    eq(judgingScorecards.phase, state.phase), eq(judgingScorecards.version, state.version),
    eq(judgingScorecards.round, storedRound(round)),
  ));
  return rows.filter(({ judgeEmail }) => roster.has(judgeEmail)).map(({ scores, ...row }) => ({ ...row, ...scorecardValues(scores), storedScores: scores }));
}

function sameRound(state: RoundState) {
  return and(
    eq(judgingRounds.phase, state.phase),
    eq(judgingRounds.version, state.version),
    state.finalistIds ? eq(judgingRounds.finalistIds, state.finalistIds) : isNull(judgingRounds.finalistIds),
    state.finalistConfirmations
      ? eq(judgingRounds.finalistConfirmations, state.finalistConfirmations)
      : isNull(judgingRounds.finalistConfirmations),
  );
}

async function ensureRound(state: RoundState) {
  await getDb().insert(judgingRounds).values({ phase: state.phase, version: 0 }).onConflictDoNothing();
}

export async function saveScorecard(
  state: RoundState, round: JudgingRound, email: string, scores: ScoreMap, finalized: boolean,
  saveOrder?: number, reopen?: StoredScores,
) {
  await ensureRound(state);
  const db = getDb();
  const gate = db.select({ phase: judgingRounds.phase }).from(judgingRounds).where(sameRound(state));
  const stored = saveOrder === undefined ? scores : { saveOrder, scores };
  const latestOrder = sql<number>`coalesce(json_extract(${judgingScorecards.scores}, '$.saveOrder'), 0)`;
  // Compare orders in D1 so overlapping requests cannot overwrite the newest save.
  const newer = saveOrder === undefined
    ? eq(latestOrder, 0)
    : or(lt(latestOrder, saveOrder), eq(judgingScorecards.scores, stored));
  const [saved] = await db.insert(judgingScorecards).select(sql`
    select ${state.phase}, ${state.version}, ${storedRound(round)}, ${email}, ${JSON.stringify(stored)}, ${finalized ? 1 : 0}
    where exists ${gate}
  `).onConflictDoUpdate({
    target: [judgingScorecards.phase, judgingScorecards.version, judgingScorecards.round, judgingScorecards.judgeEmail],
    set: { scores: stored, finalized },
    setWhere: and(
      newer,
      or(eq(judgingScorecards.finalized, false), reopen ? eq(judgingScorecards.scores, reopen) : undefined),
    ),
  }).returning({ scores: judgingScorecards.scores });
  return Boolean(saved);
}

export async function saveFinalistConfirmations(
  state: RoundState, finalistConfirmations: FinalistConfirmations, finalistIds: string[] | null,
) {
  await ensureRound(state);
  const [saved] = await getDb().update(judgingRounds).set({ finalistConfirmations, finalistIds })
    .where(sameRound(state)).returning({ version: judgingRounds.version });
  return Boolean(saved);
}

export async function savePracticeWinners(state: RoundState, ids: string[]) {
  const [saved] = await getDb().update(judgingRounds).set({ practiceWinnerIds: ids.length ? { rankedIds: ids } : null })
    .where(sameRound(state)).returning({ version: judgingRounds.version });
  return Boolean(saved);
}

export async function resetRehearsal(state: RoundState) {
  await ensureRound(state);
  const [saved] = await getDb().update(judgingRounds).set({
    version: state.version + 1, finalistIds: null, finalistConfirmations: null, practiceWinnerIds: null,
  })
    .where(sameRound(state)).returning({ version: judgingRounds.version });
  return Boolean(saved);
}
