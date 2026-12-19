import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { winnerPublication } from "@/db/schema";
import { listSubmissions } from "../submissions/store";
import { submissionsClosed } from "../submissions/validation";
import { readWinnerSelection } from "./selection";

const publicationId = "published";

export async function publishedWinnerSelection() {
  const [record] = await getDb().select().from(winnerPublication)
    .where(eq(winnerPublication.id, publicationId));
  return readWinnerSelection(record?.submissionIds);
}

export async function replacePublishedWinners(submissionIds: string[]) {
  // A single row and upsert keep the complete published set atomic.
  const selection = submissionIds.length ? { rankedIds: submissionIds } : [];
  await getDb().insert(winnerPublication).values({ id: publicationId, submissionIds: selection })
    .onConflictDoUpdate({ target: winnerPublication.id, set: { submissionIds: selection } });
}

type Winner = { project: string; place?: number };

export async function winnersFor(ids: string[], ranked: boolean): Promise<Winner[]> {
  if (!ids.length) return [];
  const entries = await listSubmissions();
  const projects = new Map(entries.map(({ id, project }) => [id, project]));
  return ids.flatMap((id, index) => {
    const project = projects.get(id);
    if (!project) return [];
    return ranked ? [{ project, place: index + 1 }] : [{ project }];
  });
}

export async function listWinners(): Promise<Winner[]> {
  if (!submissionsClosed(Date.now())) return [];
  const { ids, ranked } = await publishedWinnerSelection();
  return winnersFor(ids, ranked);
}
