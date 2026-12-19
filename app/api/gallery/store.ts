import { listSubmissions } from "../submissions/store";
import { submissionsClosed } from "../submissions/validation";
import { publishedWinnerSelection } from "../winners/store";
import { projectForGallery, winnersForGallery } from "./projection";

export async function listGalleryProjects() {
  const entries = await listSubmissions();
  return entries.map(projectForGallery);
}

export async function listGalleryWinners() {
  if (!submissionsClosed()) return [];
  const { ids, ranked } = await publishedWinnerSelection();
  return ids.length ? winnersForGallery(await listSubmissions(), ids, ranked) : [];
}
