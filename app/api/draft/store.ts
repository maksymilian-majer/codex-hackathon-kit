import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { submissions } from "@/db/schema";
import type { Draft, DraftState } from "./validation";

export function draftStateVersion(userId: string) {
  return sql<number>`coalesce((
    select max(draft_version + case when status = 'submitted' then 1 else 0 end)
    from submissions
    where user_id = ${userId}
  ), 0)`;
}

export async function getDraft(userId: string): Promise<DraftState> {
  const [record] = await getDb().select({
    id: submissions.id,
    version: submissions.draftVersion,
    status: submissions.status,
    draft: submissions.payload,
  }).from(submissions)
    .where(and(eq(submissions.userId, userId), isNotNull(submissions.draftVersion)))
    .orderBy(desc(submissions.draftVersion)).limit(1);

  if (record?.status === "draft") {
    return { id: record.id, version: record.version ?? 0, draft: record.draft };
  }
  return { id: null, version: record?.version == null ? 0 : record.version + 1, draft: null };
}

export async function saveDraft(userId: string, version: number, draft: Draft): Promise<DraftState | undefined> {
  const id = crypto.randomUUID();
  // Existing project keys are required and unique. This prefix reserves a private namespace for drafts.
  const key = `\0draft:${id}`;
  const [saved] = await getDb().insert(submissions).select(sql`
    select ${id}, ${key}, ${userId}, ${new Date().toISOString()}, ${JSON.stringify(draft)}, 'draft', ${version}, null
    where ${draftStateVersion(userId)} = ${version}
  `).onConflictDoUpdate({
    target: submissions.userId,
    targetWhere: sql`status = 'draft'`,
    set: { payload: draft },
    setWhere: eq(submissions.draftVersion, version),
  }).returning({ id: submissions.id, version: submissions.draftVersion, draft: submissions.payload });

  if (saved) return { ...saved, version };
}
