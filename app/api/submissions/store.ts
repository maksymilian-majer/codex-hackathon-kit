import { and, eq, notExists, sql } from "drizzle-orm";
import { groupAt, hackathonConfig, type JudgeGroup } from "@/hackathon.config";
import { getDb } from "@/db";
import { submissions } from "@/db/schema";
import { draftStateVersion } from "../draft/store";
import { projectKey, submissionsClosed, type SavedSubmission, type SubmissionEntry } from "./validation";

export type AssignedSubmission = SubmissionEntry & { group: JudgeGroup };

export async function saveSubmission(
  payload: SavedSubmission,
  userId: string,
  now: number,
  draftVersion?: number,
  draftId?: string,
  invalidForNew?: string,
) {
  const db = getDb();
  const key = projectKey(payload.project);
  const closed = submissionsClosed(now);
  const limit = hackathonConfig.maxSubmissionsPerUser;
  const countSubmitted = db.select({ count: sql<number>`count(*)` }).from(submissions)
    .where(and(eq(submissions.userId, userId), eq(submissions.status, "submitted")));
  if (!closed && !invalidForNew) {
    const createdAt = new Date(now).toISOString();
    const nextOrder = sql<number>`(select coalesce(max(submission_order), 0) + 1 from submissions)`;
    const receiptFields = { id: submissions.id, createdAt: submissions.createdAt };
    const activeDraft = and(eq(submissions.userId, userId), eq(submissions.status, "draft"));
    // Both write paths check the cap in SQL so simultaneous submissions cannot exceed it.
    const belowLimit = sql`(${countSubmitted}) < ${limit}`;
    const promote = db.update(submissions).set({
      projectKey: key, createdAt, payload, status: "submitted", submissionOrder: nextOrder,
    }).where(and(
      activeDraft,
      draftVersion === undefined ? undefined : eq(submissions.draftVersion, draftVersion),
      draftId === undefined ? undefined : eq(submissions.id, draftId),
      belowLimit,
      notExists(db.select({ id: submissions.id }).from(submissions).where(eq(submissions.projectKey, key))),
    )).returning(receiptFields);

    // Older clients may submit directly before their first draft save. Reserve the version in the same transaction.
    const version = draftStateVersion(userId);
    const insert = db.insert(submissions).select(sql`
      select ${crypto.randomUUID()}, ${key}, ${userId}, ${createdAt}, ${JSON.stringify(payload)}, 'submitted', ${version}, ${nextOrder}
      where ${notExists(db.select({ id: submissions.id }).from(submissions).where(activeDraft))}
        and ${belowLimit}
        ${draftVersion === undefined ? sql`` : sql`and ${version} = ${draftVersion}`}
    `)
      .onConflictDoNothing({ target: submissions.projectKey })
      .returning(receiptFields);

    const [promoted, inserted = []] = draftId === undefined ? await db.batch([promote, insert]) : [await promote];
    const [receipt] = promoted.length ? promoted : inserted;
    if (receipt) return { status: 201, body: receipt };
  }

  const [existing] = await db.select().from(submissions)
    .where(and(eq(submissions.projectKey, key), eq(submissions.status, "submitted")));
  if (existing?.userId === userId && (draftId === undefined || draftId === existing.id) &&
      JSON.stringify(existing.payload) === JSON.stringify(payload)) {
    return { status: 200, body: { id: existing.id, createdAt: existing.createdAt } };
  }
  if (closed) return { status: 403, body: { error: "Submissions are closed." } };
  if (invalidForNew) return { status: 400, body: { error: invalidForNew } };
  if (existing) return { status: 409, body: { error: "This project name has already been submitted." } };
  const [submitted] = await countSubmitted;
  if (submitted.count >= limit) {
    return { status: 409, body: { error: `You can submit up to ${limit} ${limit === 1 ? "project" : "projects"}. Any saved draft is still available.` } };
  }
  return { status: 409, body: { error: "This draft is out of date. Reload to continue." } };
}

export async function listSubmissions(): Promise<AssignedSubmission[]> {
  const records = await getDb().select({
    id: submissions.id,
    createdAt: submissions.createdAt,
    payload: submissions.payload,
  }).from(submissions).where(eq(submissions.status, "submitted"))
    .orderBy(sql`submission_order is not null`, sql`coalesce(submission_order, rowid)`);

  // Legacy receipts precede all rows with a recorded submission order.
  return records.map(({ id, createdAt, payload }, index) => ({
    ...payload as SavedSubmission, id, createdAt, group: groupAt(index),
  }));
}
