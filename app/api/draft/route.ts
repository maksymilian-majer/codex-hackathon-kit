import { getChatGPTUser } from "@/app/chatgpt-auth";
import { isCrossOriginMutation, json, readMutationJson } from "../responses";
import { submissionBodyLimit, submissionsClosed } from "../submissions/validation";
import { getDraft, saveDraft } from "./store";
import { isDraftVersion, parseDraft } from "./validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "Sign in with ChatGPT to open your draft." }, 401);

  try {
    return json(await getDraft(user.userId));
  } catch {
    return json({ error: "We could not load your draft. Please try again." }, 500);
  }
}

export async function PUT(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "Sign in with ChatGPT to save your draft." }, 401);
  if (isCrossOriginMutation(request)) return json({ error: "Cross-origin changes are forbidden." }, 403);

  const { body, error } = await readMutationJson(request, submissionBodyLimit);
  if (error) return error;
  if (!body || typeof body !== "object" || !("version" in body) || !isDraftVersion(body.version) || !("draft" in body)) {
    return json({ error: "Provide a valid draft version and draft." }, 400);
  }
  const draft = parseDraft(body.draft);
  if (!draft) return json({ error: "The draft fields are invalid or exceed their size limits." }, 400);

  if (submissionsClosed(Date.now())) return json({ error: "Submissions are closed." }, 403);

  try {
    const saved = await saveDraft(user.userId, body.version, draft);
    if (!saved) return json({ error: "This draft is out of date. Reload to continue." }, 409);
    return json(saved);
  } catch {
    return json({ error: "We could not save your draft. Please try again." }, 500);
  }
}
