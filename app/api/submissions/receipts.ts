import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { submissions } from "@/db/schema";

export async function getSubmissionReceipt(id: string, userId: string): Promise<{ id: string; createdAt: string } | null> {
  const [receipt] = await getDb().select({
    id: submissions.id,
    createdAt: submissions.createdAt,
  }).from(submissions).where(and(
    eq(submissions.id, id),
    eq(submissions.userId, userId),
    eq(submissions.status, "submitted"),
  ));

  return receipt ?? null;
}
