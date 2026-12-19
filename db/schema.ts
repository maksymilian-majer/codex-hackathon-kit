import { sql } from "drizzle-orm";
import { integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { Draft } from "../app/api/draft/validation";
import type { SavedSubmission } from "../app/api/submissions/validation";
import type { FinalistConfirmations, JudgingPhase, StoredJudgingRound, StoredScores } from "../app/api/judging/validation";
import type { WinnerSelection } from "../app/api/winners/selection";

export const submissions = sqliteTable("submissions", {
  id: text("id").primaryKey(),
  projectKey: text("project_key").notNull().unique(),
  userId: text("user_id").notNull(),
  createdAt: text("created_at").notNull(),
  payload: text("payload", { mode: "json" }).$type<SavedSubmission | Draft>().notNull(),
  status: text("status", { enum: ["draft", "submitted"] }).notNull().default("submitted"),
  draftVersion: integer("draft_version"),
  submissionOrder: integer("submission_order"),
}, (table) => [
  uniqueIndex("submissions_active_draft_unique").on(table.userId).where(sql`status = 'draft'`),
  uniqueIndex("submissions_submission_order_unique").on(table.submissionOrder),
]);

export const nominations = sqliteTable("nominations", {
  judgeId: text("judge_id").primaryKey(),
  submissionIds: text("submission_ids", { mode: "json" }).$type<string[]>().notNull(),
});

export const judgingRounds = sqliteTable("judging_rounds", {
  phase: text("phase").$type<JudgingPhase>().primaryKey(),
  version: integer("version").notNull(),
  finalistIds: text("finalist_ids", { mode: "json" }).$type<string[]>(),
  finalistConfirmations: text("finalist_confirmations", { mode: "json" }).$type<FinalistConfirmations>(),
  practiceWinnerIds: text("practice_winner_ids", { mode: "json" }).$type<WinnerSelection>(),
});

export const judgingScorecards = sqliteTable("judging_scorecards", {
  phase: text("phase").$type<JudgingPhase>().notNull(),
  version: integer("version").notNull(),
  round: integer("round").$type<StoredJudgingRound>().notNull(),
  judgeEmail: text("judge_email").notNull(),
  scores: text("scores", { mode: "json" }).$type<StoredScores>().notNull(),
  finalized: integer("finalized", { mode: "boolean" }).notNull(),
}, (table) => [
  primaryKey({ columns: [table.phase, table.version, table.round, table.judgeEmail] }),
]);

export const winnerPublication = sqliteTable("winner_publication", {
  id: text("id").primaryKey(),
  submissionIds: text("submission_ids", { mode: "json" }).$type<WinnerSelection>().notNull(),
});
