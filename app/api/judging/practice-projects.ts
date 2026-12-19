import { groupAt, hackathonConfig } from "@/hackathon.config";
import type { AssignedSubmission } from "../submissions/store";

const examples = [
  "Workshop planner",
  "Accessibility checklist",
  "Trail conditions dashboard",
  "Classroom feedback sorter",
  "Volunteer scheduling assistant",
  "Recipe organizer",
  "Document comparison tool",
  "Community garden calendar",
  "Notebook search",
  "Transit delay map",
];

const projectsPerGroup = Math.ceil(hackathonConfig.winnerCount / hackathonConfig.groupCount);
const practiceProjectCount = Math.max(examples.length, hackathonConfig.groupCount * projectsPerGroup);

export const practiceProjects: (AssignedSubmission & { practiceOnly: true })[] = Array.from({
  length: practiceProjectCount,
}, (_, index) => {
  const id = `demo-${String(index + 1).padStart(2, "0")}`;
  const base = `https://example.com/${id}`;
  const example = examples[index % examples.length];
  const project = `[Demo] ${example}${index >= examples.length ? ` (${index + 1})` : ""}`;
  return {
    id,
    group: groupAt(index),
    practiceOnly: true,
    project,
    createdAt: "2000-01-01T12:00:00Z",
    members: ["Sample contributor"],
    email: `${id}@example.com`,
    demo: `${base}/demo`,
    repo: `${base}/source`,
    problem: `Organize the sample workflow for ${example.toLowerCase()}.`,
    impact: "A common view lets every contributor check the status of sample items.",
    original: "The example groups sample requests by the next step.",
    codex: "Codex helped draft the component and the sample tests.",
    promptOutcome: `## Project summary\n\n**Project name:** ${project}\n\nThis fictional project uses sample data.\n\n## Working code\n\nThe operator loads a sample file and verifies that the view displays its items.`,
    live: "",
    additionalLinks: "",
    socialPosts: "",
  };
});
