import { practiceProjects } from "../judging/practice-projects";
import { listSubmissions } from "./store";
import { submissionsClosed } from "./validation";

export async function listReviewProjects() {
  const submitted = await listSubmissions();
  return submissionsClosed(Date.now()) ? submitted : [...submitted, ...practiceProjects];
}

export async function getReviewProject(id: string) {
  const project = (await listReviewProjects()).find((entry) => entry.id === id);
  return project ? { id: project.id, project: project.project, group: project.group } : null;
}
