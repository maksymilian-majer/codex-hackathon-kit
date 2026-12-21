import { getChatGPTUser } from "@/app/chatgpt-auth";
import { roleFor } from "@/app/roles";
import { isCrossOriginMutation, json, readMutationJson } from "../responses";
import { isDraftVersion } from "../draft/validation";
import { listReviewProjects } from "./review";
import { saveSubmission } from "./store";
import { parseSubmission, submissionBodyLimit } from "./validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "Sign in with ChatGPT to submit." }, 401);
  if (isCrossOriginMutation(request)) return json({ error: "Cross-origin changes are forbidden." }, 403);

  const { body, error } = await readMutationJson(request, submissionBodyLimit);
  if (error) return error;

  const current = parseSubmission(body);
  const payload = typeof current === "string" ? parseSubmission(body, true) : current;
  if (typeof payload === "string") return json({ error: current }, 400);
  const draftVersion = body && typeof body === "object" && "draftVersion" in body ? body.draftVersion : undefined;
  const draftId = body && typeof body === "object" && "draftId" in body ? body.draftId : undefined;
  if (draftVersion !== undefined && !isDraftVersion(draftVersion)) {
    return json({ error: "Provide a valid draft version." }, 400);
  }
  if (draftId !== undefined && (draftVersion === undefined || typeof draftId !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(draftId))) {
    return json({ error: "Provide a valid draft ID and version." }, 400);
  }

  try {
    const invalidForNew = typeof current === "string" ? current : undefined;
    const result = await saveSubmission(payload, user.userId, Date.now(), draftVersion, draftId, invalidForNew);
    return json(result.body, result.status);
  } catch {
    return json({ error: "We could not save the submission. Please try again." }, 500);
  }
}

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "Sign in with ChatGPT to view submissions." }, 401);
  const role = roleFor(user.email);
  if (role === "participant") return json({ error: "You do not have access to submissions." }, 403);

  try {
    const entries = await listReviewProjects(role);
    if (role === "organizer") return json({ entries });
    const judgeEntries = entries.map((entry) =>
      Object.fromEntries(Object.entries(entry).filter(([field]) => field !== "email")),
    );
    return json({ entries: judgeEntries });
  } catch {
    return json({ error: "We could not load submissions. Please try again." }, 500);
  }
}
