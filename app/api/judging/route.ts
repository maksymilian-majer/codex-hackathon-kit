import { getChatGPTUser } from "@/app/chatgpt-auth";
import { hackathonConfig, judgingGroups } from "@/hackathon.config";
import { canJudge, roleFor, type JudgeGroup } from "@/app/roles";
import { isCrossOriginMutation, json, readMutationJson } from "../responses";
import { assignedScores, currentJudgingPhase, judgingResponse, readJudging } from "./state";
import { resetRehearsal, saveFinalistConfirmations, savePracticeWinners, saveScorecard } from "./store";
import { completeScorecard, confirmGroup, readScores, type JudgingPhase } from "./validation";

export const dynamic = "force-dynamic";

function stale() {
  return json({ error: "Judging has changed. Reload to continue." }, 409);
}

async function confirmFinalists(phase: JudgingPhase, email: string, version: unknown, group: JudgeGroup, ids: string[]) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const data = await readJudging(phase);
    if (version !== data.state.version || currentJudgingPhase() !== phase) return stale();
    const groupProjects = data.entries.filter((entry) => entry.group === group);
    const selected = groupProjects.filter(({ id }) => ids.includes(id)).map(({ id }) => id);
    if (selected.length !== ids.length) {
      return json({ error: "Choose submitted projects from the selected group." }, 400);
    }

    const existing = data.confirmations[group];
    if (existing) {
      if (existing.organizerEmail === email && existing.ids.length === ids.length &&
          existing.ids.every((id) => ids.includes(id))) return json(judgingResponse(data, email, true));
      return json({ error: "Finalists for this group are already confirmed." }, 409);
    }
    if (data.current.round !== 1 || !data.current.complete) {
      return json({ error: "Wait for all round-one scorecards before confirming finalists." }, 409);
    }

    const confirmation = confirmGroup(data.confirmations, data.entries, data.activeGroups, group, { ids: selected, organizerEmail: email });
    if ("error" in confirmation) return json({ error: confirmation.error }, confirmation.status);
    if (await saveFinalistConfirmations(data.state, confirmation.confirmations, confirmation.finalistIds)) {
      return json(judgingResponse(await readJudging(phase), email, true));
    }
  }
  return stale();
}

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "Sign in with ChatGPT to open judging." }, 401);
  const organizer = roleFor(user.email) === "organizer";
  if (!organizer && !canJudge(user.email)) return json({ error: "You do not have judging access." }, 403);

  try {
    return json(judgingResponse(await readJudging(currentJudgingPhase()), user.email.trim().toLowerCase(), organizer));
  } catch {
    return json({ error: "We could not load judging. Please try again." }, 500);
  }
}

export async function PUT(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "Sign in with ChatGPT to update judging." }, 401);
  const organizer = roleFor(user.email) === "organizer";
  const email = user.email.trim().toLowerCase();
  if (!organizer && !canJudge(email)) return json({ error: "You do not have judging access." }, 403);
  if (isCrossOriginMutation(request)) return json({ error: "Cross-origin changes are forbidden." }, 403);

  const { body, error } = await readMutationJson(request, 256 * 1024);
  if (error) return error;
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Provide a judging action." }, 400);
  const values = body as Record<string, unknown>;
  const phase = currentJudgingPhase();

  try {
    if (values.action === "confirm-finalists") {
      if (!organizer) return json({ error: "Only organizers can confirm finalists." }, 403);
      if (values.phase !== phase || values.round !== 1) return stale();
      const { group, ids } = values;
      if (typeof group !== "string" || !judgingGroups.includes(group) || !Array.isArray(ids) ||
          ids.length < 1 || ids.length > hackathonConfig.finalistsPerGroup ||
          ids.some((id) => typeof id !== "string") || new Set(ids).size !== ids.length) {
        return json({ error: `Choose 1 to ${hackathonConfig.finalistsPerGroup} distinct projects from one group.` }, 400);
      }
      return await confirmFinalists(phase, email, values.version, group, ids);
    }

    const data = await readJudging(phase);
    const { state, current } = data;
    if (values.phase !== phase || values.version !== state.version || values.round !== current.round ||
      currentJudgingPhase() !== phase) return stale();

    switch (values.action) {
      case "save":
      case "submit": {
        const eligible = current.assignments.get(email);
        const finalize = values.action === "submit";
        if (!eligible?.length) {
          return json({ error: "You do not have projects to rate in this round." }, 403);
        }
        const scores = readScores(values.scores, eligible, current.round);
        if (!scores) return json({ error: current.round === 2
          ? "Enter one final score from 1 to 5 for each finalist."
          : `Enter ${hackathonConfig.criteria.length} ratings from 1 to 5 for projects assigned to you.` }, 400);
        const order = values.saveOrder;
        if (order !== undefined && (typeof order !== "number" || !Number.isSafeInteger(order) || order < 1)) {
          return json({ error: "Provide a valid score save order." }, 400);
        }
        if (finalize && !completeScorecard(scores, eligible, current.round)) {
          return json({ error: current.round === 2
            ? "Give every finalist a final score before submitting."
            : "Rate every assigned project on all criteria before submitting." }, 400);
        }
        const own = current.scorecards.find(({ judgeEmail }) => judgeEmail === email);
        if (current.finalized.some(({ judgeEmail }) => judgeEmail === email)) {
          return finalize && JSON.stringify(assignedScores(own?.scores ?? {}, eligible)) === JSON.stringify(scores)
            ? json(judgingResponse(data, email, organizer))
            : json({ error: "Your scorecard has already been submitted." }, 409);
        }
        const reopen = current.round === 1 && own?.finalized ? own.storedScores : undefined;
        if (!(await saveScorecard(state, current.round, email, scores, finalize, order, reopen))) {
          return json({ error: "A newer scorecard has already been saved. Reload to continue.", code: "stale_score_save" }, 409);
        }
        break;
      }
      case "start-final": {
        return json({ error: "Each group with entries needs a finalist confirmation. Reload to continue." }, 409);
      }
      case "select-practice-winners": {
        if (!organizer || phase !== "rehearsal") return json({ error: "Only organizers can select practice winners during rehearsal." }, 403);
        if (current.round !== 2 || !current.complete || current.projects.length < hackathonConfig.winnerCount) {
          return json({ error: "Wait for the practice final to finish with enough finalists for the configured winner count." }, 409);
        }
        const { ids } = values;
        if (!Array.isArray(ids) || (ids.length !== 0 && ids.length !== hackathonConfig.winnerCount) ||
            ids.some((id) => typeof id !== "string") || new Set(ids).size !== ids.length) {
          return json({ error: `Choose exactly ${hackathonConfig.winnerCount} distinct practice finalists.` }, 400);
        }
        if (ids.length && values.ranked !== true) {
          return json({ error: "Confirm the first, second, and third practice places before saving." }, 400);
        }
        const finalists = new Set(current.projects.map(({ id }) => id));
        if (ids.some((id) => !finalists.has(id))) return json({ error: "Choose winners from the current practice finalists." }, 400);
        if (!(await savePracticeWinners(state, ids))) return stale();
        break;
      }
      case "reset":
        if (!organizer || phase !== "rehearsal") return json({ error: "Only organizers can reset rehearsal." }, 403);
        if (!(await resetRehearsal(state))) return stale();
        break;
      default:
        return json({ error: "Unknown judging action." }, 400);
    }
    return json(judgingResponse(await readJudging(phase), email, organizer));
  } catch {
    return json({ error: "We could not update judging. Please try again." }, 500);
  }
}
