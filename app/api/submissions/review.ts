import { practiceProjects } from "../judging/practice-projects";
import { listSubmissions } from "./store";
import { submissionsClosed } from "./validation";

type ReviewRole = "organizer" | "judge";

export async function listReviewProjects(role: ReviewRole) {
  const closed = submissionsClosed(Date.now());
  if (!closed && role === "judge") return practiceProjects;

  const submitted = await listSubmissions();
  return closed ? submitted : [...submitted, ...practiceProjects];
}

export async function getReviewProject(id: string, role: ReviewRole) {
  const project = (await listReviewProjects(role)).find((entry) => entry.id === id);
  return project ? { id: project.id, project: project.project, group: project.group } : null;
}
