import { hackathonConfig } from "@/hackathon.config";
import { listSubmissions } from "../submissions/store";
import { submissionsClosed } from "../submissions/validation";
import { publishedWinnerSelection } from "../winners/store";
import { projectForGallery, winnersForGallery } from "./projection";

function galleryOpen(now: number) {
  return hackathonConfig.galleryOpenBeforeDeadline || submissionsClosed(now);
}

export async function listGalleryProjects(now = Date.now()) {
  if (!galleryOpen(now)) return [];
  const entries = await listSubmissions();
  return entries.map(projectForGallery);
}

export async function listGalleryWinners(now = Date.now()) {
  if (!submissionsClosed(now)) return [];
  const { ids, ranked } = await publishedWinnerSelection();
  return ids.length ? winnersForGallery(await listSubmissions(), ids, ranked) : [];
}

export async function galleryPageData() {
  const now = Date.now();
  const [projects, winners] = await Promise.all([listGalleryProjects(now), listGalleryWinners(now)]);
  return { open: galleryOpen(now), projects, winners };
}
