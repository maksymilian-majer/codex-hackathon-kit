import { hackathonConfig } from "@/hackathon.config";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { roleFor } from "@/app/roles";
import { galleryProjectName } from "../gallery/projection";
import { readJudging } from "../judging/state";
import { isCrossOriginMutation, json, readMutationJson } from "../responses";
import { submissionsClosed } from "../submissions/validation";
import { publishedWinnerSelection, replacePublishedWinners, winnersFor } from "./store";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "Sign in with ChatGPT to view the winners." }, 401);
  const organizer = roleFor(user.email) === "organizer";
  const closed = submissionsClosed(Date.now());

  try {
    const { ids, ranked } = closed || organizer ? await publishedWinnerSelection() : { ids: [], ranked: false };
    const winners = closed ? await winnersFor(ids, ranked) : [];
    if (organizer) return json({ winners, ids, ranked, closed });
    return json({ winners: winners.map((winner) => ({ ...winner, project: galleryProjectName(winner.project) })), closed });
  } catch {
    return json({ error: "We could not load winners. Please try again." }, 500);
  }
}

export async function PUT(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "Sign in with ChatGPT to publish winners." }, 401);
  if (roleFor(user.email) !== "organizer") {
    return json({ error: "Only organizers can publish winners." }, 403);
  }
  if (isCrossOriginMutation(request)) return json({ error: "Cross-origin changes are forbidden." }, 403);
  const { body, error } = await readMutationJson(request, 128 * 1024);
  if (error) return error;

  const ids = body && typeof body === "object" && "ids" in body ? body.ids : undefined;
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string" || !id) || new Set(ids).size !== ids.length) {
    return json({ error: "Choose distinct projects." }, 400);
  }
  const closed = submissionsClosed(Date.now());
  if (!closed && ids.length) return json({ error: "Winners can be published after submissions close." }, 403);
  if (ids.length && ids.length !== hackathonConfig.winnerCount) return json({ error: `Choose exactly ${hackathonConfig.winnerCount} winners.` }, 400);
  const ranked = ids.length > 0;
  if (ranked && (!body || typeof body !== "object" || !("ranked" in body) || body.ranked !== true)) {
    return json({ error: "Confirm the ranking before publishing." }, 400);
  }

  try {
    if (ids.length) {
      const { state, current } = await readJudging("actual");
      if (current.round !== 2 || !current.complete) {
        return json({ error: "Wait for all final-round scorecards before publishing winners." }, 409);
      }
      if (ids.some((id) => !state.finalistIds?.includes(id))) {
        return json({ error: "Choose winners from the finalists." }, 400);
      }
    }
    const winners = await winnersFor(ids, ranked);
    if (winners.length !== ids.length) return json({ error: "Choose existing projects." }, 400);
    await replacePublishedWinners(ids);
    return json({ winners, ids, ranked, closed });
  } catch {
    return json({ error: "We could not publish the winner selection. Please try again." }, 500);
  }
}
