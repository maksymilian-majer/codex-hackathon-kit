import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { groupAt, hackathonConfig, judgingGroups } from "../hackathon.config.ts";
import { galleryProjectName } from "../app/api/gallery/projection.ts";
import { readMutationJson } from "../app/api/responses.ts";
import { completeScorecard, confirmGroup, readScores, scorecardValues } from "../app/api/judging/validation.ts";
import { parsePromptOutcome } from "../app/api/submissions/prompt-outcome.js";
import { readWinnerSelection } from "../app/api/winners/selection.ts";
import {
  isPublicConversationUrl,
  parseSubmission,
  projectKey,
  submissionsClosed,
} from "../app/api/submissions/validation.ts";

const technicalReport = [
  "  ## Project summary", "", "**Project name:** Integration fixture", "A short summary.", "",
  "## Working code", "", "Second line with \"quoted\" content.", "",
].join("\n");

const criterionCount = hackathonConfig.criteria.length;
const criterionScores = (value) => hackathonConfig.criteria.map(() => value);

test("the server closes submissions at the configured deadline inclusive", () => {
  const cutoff = Date.parse(hackathonConfig.submissionDeadline);
  assert.equal(submissionsClosed(cutoff - 1), false);
  assert.equal(submissionsClosed(cutoff), true);
  assert.equal(submissionsClosed(cutoff + 1), true);
});

test("round-robin assignment balances 300 projects across configured groups", () => {
  const assignments = Array.from({ length: 300 }, (_, index) => groupAt(index));
  assert.deepEqual(assignments.slice(0, judgingGroups.length), judgingGroups);
  assert.deepEqual(assignments.slice(judgingGroups.length, 2 * judgingGroups.length), judgingGroups);
  const sizes = judgingGroups.map((group) => assignments.filter((assigned) => assigned === group).length);
  assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
});

test("one organizer can confirm several pools, with a second required to finish", () => {
  const groups = ["A", "B", "C"];
  const entries = groups.flatMap((group) => [{ group }, { group }, { group }]);
  const select = (group, organizerEmail) => ({ ids: [`${group}-01`, `${group}-02`], organizerEmail });
  const first = confirmGroup({}, entries, groups, "C", select("C", "one@example.test"));
  assert.equal(first.finalistIds, null);
  const second = confirmGroup(first.confirmations, entries, groups, "A", select("A", "one@example.test"));
  assert.equal(second.finalistIds, null);
  assert.equal(confirmGroup(second.confirmations, entries, groups, "B", select("B", "one@example.test")).status, 409);
  const final = confirmGroup(second.confirmations, entries, groups, "B", select("B", "two@example.test"));
  assert.deepEqual(final.finalistIds, groups.flatMap((group) => select(group, "").ids));
});

test("project names share a key across case, compatibility forms and whitespace", () => {
  assert.equal(projectKey("  Ｍy\tPROJECT "), "my project");
});

test("the artifact URL can be omitted or blank and validates links when present", () => {
  const entry = {
    project: "Example", members: ["Contributor"], email: "contact@example.test",
    demo: "https://example.test/demo", problem: "Problem", impact: "Impact",
    original: "Original work", codex: "Codex support", promptOutcome: technicalReport,
    conversationUrl,
  };
  assert.equal(parseSubmission(entry).repo, "");
  assert.equal(parseSubmission({ ...entry, repo: "  \t" }).repo, "");
  assert.equal(parseSubmission({ ...entry, repo: " http://example.test/artifact " }).repo, "http://example.test/artifact");
  assert.match(parseSubmission({ ...entry, repo: "ftp://example.test/artifact" }), /HTTP or HTTPS/);
});

const shareId = "123e4567-e89b-12d3-a456-426614174000";
const conversationUrl = `https://chatgpt.com/share/${shareId}`;
const codexShareId = "0123456789abcdef0123456789abcdef";
const codexConversationUrl = `https://chatgpt.com/s/cx_${codexShareId}`;

test("conversation links require an exact official HTTPS share path", () => {
  for (const link of [
    conversationUrl,
    ` https://CHATGPT.com/share/${shareId}?utm_source=share `,
    `${conversationUrl}/`,
    codexConversationUrl,
    `${codexConversationUrl}?utm_source=share`,
  ]) assert.equal(isPublicConversationUrl(link), true, link);

  for (const link of [
    `https://chatgpt.com/s/cx_${codexShareId.slice(1)}`,
    `https://chatgpt.com/s/cx_${codexShareId}0`,
    `https://chatgpt.com/s/cx_${codexShareId.slice(1)}g`,
    `https://chatgpt.com/s/CX_${codexShareId}`,
    `https://chatgpt.com/s/task_${codexShareId}`,
    `https://chatgpt.com.phish.test/s/cx_${codexShareId}`,
    `https://someone@chatgpt.com/s/cx_${codexShareId}`,
    `${codexConversationUrl}/editor`,
    `https://chatgpt.com/c/${shareId}`, "https://chatgpt.com/codex/tasks/task_e_private",
    `https://chatgpt.com/codex/share/${shareId}`, `https://chatgpt.com/s/${shareId}`,
    `http://chatgpt.com/share/${shareId}`, `https://chat.openai.com/share/${shareId}`,
    `https://codex.openai.com/share/${shareId}`, `https://chatgpt.com.phish.test/share/${shareId}`,
    `https://chatgpt.com@phish.test/share/${shareId}`, `https://password@chatgpt.com/share/${shareId}`,
    `https://@chatgpt.com/share/${shareId}`, `https://chatgpt.com:8443/share/${shareId}`,
    `https://chatgpt.com./share/${shareId}`, "https://chatgpt.com/share/", "https://chatgpt.com/share/not-a-uuid",
    `${conversationUrl}/c`, `${conversationUrl}%2Fdef`, `https://chatgpt.com/c/../share/${shareId}`,
    `https://chatgpt.com\\share/${shareId}`,
  ]) assert.equal(isPublicConversationUrl(link), false, link);
});

test("technical reports tolerate Markdown heading and wrapper variations", () => {
  const fenced = [
    "~~~~markdown", "## **1) PROJECT SUMMARY:** ##", "", "- **Project name**: **Pipeline Scout**",
    "Traces accounts.", "", "2. working code", "", "The prototype runs locally.", "~~~~",
  ].join("\r\n");
  assert.deepEqual(parsePromptOutcome(fenced), {
    ok: true, projectName: "Pipeline Scout",
    projectSummary: "- **Project name**: **Pipeline Scout**\nTraces accounts.",
    workingCode: "The prototype runs locally.",
  });
  assert.deepEqual(parsePromptOutcome("Working code\n====\nRuns locally.\n\nProject summary\n----\nDoes something."), {
    ok: true, projectName: null, projectSummary: "Does something.", workingCode: "Runs locally.",
  });
});

test("technical reports diagnose missing and empty sections without guessing a name", () => {
  assert.deepEqual(parsePromptOutcome("## Project summary\n\n---\n\n## Working code"), {
    ok: false, errors: ["Add content under “Project summary”.", "Add content under “Working code”."],
  });
  assert.deepEqual(parsePromptOutcome("## Project summary\nA summary.\n\n```md\n## Working code\nExample\n```"), {
    ok: false, errors: ["Add a “Working code” heading."],
  });
  const conflicted = parsePromptOutcome("Project summary\nProject name: Alpha\nProject name: Beta\nWorking code\nPrototype.");
  assert.equal(conflicted.ok, true);
  assert.equal(conflicted.projectName, null);
});

test("scorecards require one rating per configured criterion and allow partial drafts", () => {
  const full = criterionScores(4);
  const partial = { own: [null, ...full.slice(1)] };
  assert.deepEqual(readScores(partial, ["own"]), partial);
  assert.equal(completeScorecard(partial, ["own"]), false);
  assert.equal(completeScorecard({ own: full }, ["own"]), true);
  assert.equal(readScores({ other: full }, ["own"]), null);
  assert.equal(readScores({ own: [6, ...full.slice(1)] }, ["own"]), null);
  assert.equal(readScores({ own: full.slice(1) }, ["own"]), null);
  assert.equal(readScores({ own: [...full, 4] }, ["own"]), null);
});

test("final scorecards accept one integer from one to five per finalist", () => {
  assert.deepEqual(readScores({ own: 5 }, ["own"], 2), { own: 5 });
  assert.equal(completeScorecard({ own: 5 }, ["own"], 2), true);
  assert.equal(completeScorecard({}, ["own"], 2), false);
  assert.equal(completeScorecard({ own: criterionScores(4) }, ["own"], 2), false);
  for (const value of [0, 6, 2.5, "4", null, criterionScores(4)]) {
    assert.equal(readScores({ own: value }, ["own"], 2), null);
  }
  assert.equal(readScores({ outside: 5 }, ["own"], 2), null);
  assert.equal(readScores({ own: 5 }, ["own"], 1), null);
});

test("legacy winner choices have no places and ranked choices preserve their order", () => {
  const ids = ["second-id", "third-id", "first-id"];
  assert.deepEqual(readWinnerSelection(ids), { ids, ranked: false });
  assert.deepEqual(readWinnerSelection({ rankedIds: ids }), { ids, ranked: true });
  assert.deepEqual(readWinnerSelection(null), { ids: [], ranked: false });
});

test("ordered judging saves preserve the existing scorecard shape", () => {
  const scores = { project: [null, ...criterionScores(3).slice(1)] };
  assert.deepEqual(scorecardValues(scores), { saveOrder: 0, scores });
  assert.deepEqual(scorecardValues({ saveOrder: 7, scores }), { saveOrder: 7, scores });
});
test("JSON size is counted on the stream without a Content-Length header", async () => {
  const request = new Request("https://example.test", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: '{"x":"é"}',
  });
  assert.equal((await readMutationJson(request, 9)).error.status, 413);
});

const base = process.env.SUBMISSIONS_TEST_URL;

async function previewFetch(url, options) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...options,
        headers: { ...options.headers, Connection: "close" },
        signal: AbortSignal.timeout(15_000),
      });
      // Drain the local response even when the test only checks its status.
      const body = await response.clone().text();
      // Wrangler's local proxy can restart a Worker between consecutive requests.
      if (attempt === 4 || response.status !== 503 || !body.includes("Your worker restarted mid-request")) {
        return response;
      }
    } catch (error) {
      const stalledRead = error.name === "TimeoutError" && (!options.method || options.method === "GET");
      if (attempt === 4 || (!stalledRead && error.cause?.code !== "ECONNRESET")) {
        throw new Error(`${options.method ?? "GET"} ${url.pathname} did not complete.`, { cause: error });
      }
    }
    await delay(50);
  }
}

test("authenticated submission, replay, review and export", { skip: !base }, async () => {
  const organizer = { id: "organizer-test", email: "organizer@example.test" };
  const judgeA = { id: "judge-a-test", email: "judge-a@example.test" };
  const judgeB = { id: "judge-b-test", email: "judge-b@example.test" };
  const legacyParticipant = { id: "participant-test", email: "participant@example.test" };
  const participant = { ...legacyParticipant, id: `participant-test-${crypto.randomUUID()}` };
  const otherParticipant = { id: "other-test", email: "other@example.test" };
  const project = `API test ${crypto.randomUUID()} winner-contact@example.test`;
  const submission = {
    project: ` ${project} `,
    members: [" First member ", "Second member"],
    email: "contact@example.test",
    demo: "https://example.test/demo",
    repo: "http://example.test/artifact",
    problem: '=1+1, "quoted"\nSecond line',
    impact: "Impact",
    original: "Original work",
    codex: "Codex support",
    promptOutcome: technicalReport,
    additionalLinks: "  https://example.test/architecture  \r\n\r\nhttps://example.test/design  ",
    socialPosts: "https://example.test/social",
    conversationUrl,
  };

  function send(path, user, payload, method = payload === undefined ? "GET" : "POST") {
    const headers = {};
    if (user) {
      headers["oai-authenticated-user-id"] = user.id;
      headers["oai-authenticated-user-email"] = user.email;
    }
    if (payload !== undefined) headers["Content-Type"] = "application/json";
    return previewFetch(new URL(path, base), {
      headers,
      method,
      body: payload === undefined ? undefined : JSON.stringify(payload),
      redirect: "manual",
    });
  }

  const nominate = (user, ids) => send("/api/nominations", user, { ids }, "PUT");

  assert.equal((await send("/api/submissions", null, submission)).status, 401);
  assert.equal((await send("/api/submissions", null)).status, 401);
  assert.equal((await send("/api/export", null)).status, 401);
  assert.equal((await send("/api/submissions", participant)).status, 403);
  assert.equal((await send("/api/export", judgeA)).status, 403);
  assert.equal((await send("/api/export", participant)).status, 403);
  assert.equal((await nominate(null, [])).status, 401);
  assert.equal((await nominate(participant, [])).status, 410);
  assert.equal((await nominate(organizer, [])).status, 410);

  for (const change of [
    { email: "invalid" },
    { demo: "http://example.test/demo" },
    { live: "http://example.test/live" },
    { repo: "javascript:alert(1)" },
    { promptOutcome: "" },
    { promptOutcome: null },
    { promptOutcome: "## Project summary\nOnly one section." },
    { promptOutcome: "## Project summary\nSummary.\n## Working code\n---" },
    { conversationUrl: undefined },
    { conversationUrl: "   " },
    { conversationUrl: "https://chatgpt.com/c/private" },
    { additionalLinks: "https://example.test/design\nhttp://example.test/other" },
    { socialPosts: ["https://example.test/social"] },
    { socialPosts: "https://example.test/path with spaces" },
    { members: [] },
    { members: ["First", "Second", "Third", "Fourth"] },
    { members: ["   "] },
    { members: ["a".repeat(121)] },
    { project: "a".repeat(181) },
    { promptOutcome: "a".repeat(50001) },
  ]) {
    const invalid = await send("/api/submissions", participant, { ...submission, ...change });
    assert.equal(invalid.status, 400);
    assert.equal(typeof (await invalid.json()).error, "string");
  }
  assert.equal(parseSubmission(submission).live, "");
  const maxOutcome = technicalReport + "x".repeat(50000 - technicalReport.length);
  assert.equal(parseSubmission({ ...submission, promptOutcome: maxOutcome }).promptOutcome, maxOutcome);
  const oldPayload = {
    ...submission,
    promptOutcome: undefined,
    conversationUrl: undefined,
    readiness: "Pilot-ready",
    testing: "Tested browser submissions",
    data: "Synthetic fixture",
  };
  assert.equal((await send("/api/submissions", participant, oldPayload)).status, 400);

  const simultaneous = await Promise.all([
    send("/api/submissions", participant, submission),
    send("/api/submissions", participant, submission),
  ]);
  assert.deepEqual(simultaneous.map(({ status }) => status).sort(), [200, 201]);
  const [receipt, retryReceipt] = await Promise.all(simultaneous.map((response) => response.json()));
  assert.deepEqual(retryReceipt, receipt);
  assert.equal(typeof receipt.id, "string");
  assert.equal(new Date(receipt.createdAt).toISOString(), receipt.createdAt);
  assert.equal((await send("/api/submissions", otherParticipant, submission)).status, 409);
  assert.equal((await send("/api/submissions", participant, { ...submission, project: project.toUpperCase() })).status, 409);

  const firstView = (await (await send("/api/submissions", organizer)).json()).entries;
  for (let index = 1; index < 8; index += 1) {
    const author = { ...participant, id: `${participant.id}-${index}` };
    const response = await send("/api/submissions", author, { ...submission, project: `${project} ${index}` });
    assert.equal(response.status, 201);
  }

  const organizerList = await send("/api/submissions", organizer);
  const judgeAList = await send("/api/submissions", judgeA);
  const judgeBList = await send("/api/submissions", judgeB);
  for (const response of [organizerList, judgeAList, judgeBList]) {
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /no-store/);
  }
  const allEntries = (await organizerList.json()).entries;
  const demos = allEntries.filter((entry) => entry.practiceOnly);
  assert.deepEqual(demos.map(({ id }) => id).sort(), Array.from({ length: 10 }, (_, index) =>
    `demo-${String(index + 1).padStart(2, "0")}`,
  ));
  assert.equal(demos.filter(({ group }) => group === "A").length, 5);
  assert.equal(demos.filter(({ group }) => group === "B").length, 5);
  assert.ok(demos.every(({ project }) => project.startsWith("[Demo] ")));
  assert.ok(demos.every(({ promptOutcome }) => parsePromptOutcome(promptOutcome).ok));
  const fixtureEntries = allEntries.filter((entry) => entry.project.startsWith(project));
  const groupA = (await judgeAList.json()).entries;
  const groupB = (await judgeBList.json()).entries;
  assert.equal(fixtureEntries.length, 8);
  assert.ok(fixtureEntries.every((entry, index) => entry.project === (index === 0 ? project : `${project} ${index}`)));
  assert.equal(fixtureEntries[0].group, firstView.find((entry) => entry.id === receipt.id).group);
  assert.ok(fixtureEntries.every((entry, index) => index === 0 || entry.group !== fixtureEntries[index - 1].group));
  assert.deepEqual(groupA.map(({ id }) => id), demos.map(({ id }) => id));
  assert.deepEqual(groupB.map(({ id }) => id), demos.map(({ id }) => id));
  assert.ok(Math.abs(allEntries.filter(({ group }) => group === "A").length - allEntries.filter(({ group }) => group === "B").length) <= 1);
  assert.ok([...groupA, ...groupB].every((entry) => !("email" in entry) && !("nominationCount" in entry)));
  assert.equal(fixtureEntries[0].email, submission.email);
  assert.deepEqual(fixtureEntries[0].members, ["First member", "Second member"]);
  assert.equal(fixtureEntries[0].promptOutcome, submission.promptOutcome);
  assert.equal(fixtureEntries[0].additionalLinks, "https://example.test/architecture\nhttps://example.test/design");
  assert.equal(fixtureEntries[0].socialPosts, submission.socialPosts);
  assert.equal(fixtureEntries[0].conversationUrl, submission.conversationUrl);
  const practiceReview = await send(`/judging/${demos[0].id}`, judgeA);
  assert.equal(practiceReview.status, 307);
  assert.equal(new URL(practiceReview.headers.get("location"), base).searchParams.get("project"), demos[0].id);
  const organizerReview = await send(`/judging/${receipt.id}`, organizer);
  assert.equal(organizerReview.status, 307);
  assert.equal(new URL(organizerReview.headers.get("location"), base).searchParams.get("project"), receipt.id);
  assert.equal((await send(`/judging/${receipt.id}`, judgeA)).status, 404);
  assert.ok(["readiness", "testing", "data"].every((field) => !(field in fixtureEntries[0])));
  assert.equal("userId" in fixtureEntries[0], false);

  const csv = await send("/api/export", organizer);
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get("content-disposition"), /attachment/);
  assert.match(csv.headers.get("cache-control"), /no-store/);
  assert.equal(csv.headers.get("x-content-type-options"), "nosniff");
  const submitPage = await send("/submit", participant);
  assert.equal(submitPage.status, 200);
  assert.equal(submitPage.headers.get("cache-control"), "private, no-store");
  assert.equal(submitPage.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  const text = await csv.text();
  assert.doesNotMatch(text, /"demo-\d\d"|\[Demo\] /);
  assert.ok(text.includes(`"${receipt.id}","${receipt.createdAt}","${project}"`));
  assert.ok(text.includes(`"'=1+1, ""quoted""\nSecond line"`));
  assert.match(text.split("\r\n")[0], /promptOutcome/);
  assert.ok(text.includes(`"${technicalReport.replaceAll('"', '""')}"`));
  assert.ok(text.includes(`"https://example.test/architecture\nhttps://example.test/design","https://example.test/social"`));
  assert.ok(text.includes(`"${submission.conversationUrl}"`));

  const legacyEntry = allEntries.find((entry) => entry.project.startsWith("API test ") && "readiness" in entry);
  if (process.env.SUBMISSIONS_TEST_LEGACY) assert.ok(legacyEntry, "Expected a legacy API fixture");
  if (legacyEntry) {
    assert.equal("promptOutcome" in legacyEntry, false);
    assert.equal(typeof legacyEntry.testing, "string");
    assert.equal(typeof legacyEntry.data, "string");
    const fields = ["project", "members", "email", "demo", "repo", "problem", "impact", "original", "codex", "readiness", "testing", "data", "live"];
    const legacyPayload = Object.fromEntries(fields.map((field) => [field, legacyEntry[field]]));
    const replay = await send("/api/submissions", legacyParticipant, legacyPayload);
    assert.equal(replay.status, 200);
    assert.deepEqual(await replay.json(), { id: legacyEntry.id, createdAt: legacyEntry.createdAt });
    assert.ok(text.includes(`"","${legacyEntry.live}","","","","${legacyEntry.readiness}","${legacyEntry.testing}","${legacyEntry.data}"`));
  }

  const previousEntry = allEntries.find((entry) => entry.project.startsWith("API test ") &&
    typeof entry.promptOutcome === "string" && !("conversationUrl" in entry));
  if (process.env.SUBMISSIONS_TEST_LEGACY) assert.ok(previousEntry, "Expected a pre-conversation-URL fixture");
  if (previousEntry) {
    const fields = ["project", "members", "email", "demo", "repo", "problem", "impact", "original", "codex",
      "promptOutcome", "live", "additionalLinks", "socialPosts"];
    const previousPayload = Object.fromEntries(fields.map((field) => [field, previousEntry[field]]));
    const replay = await send("/api/submissions", legacyParticipant, previousPayload);
    assert.equal(replay.status, 200);
    assert.deepEqual(await replay.json(), { id: previousEntry.id, createdAt: previousEntry.createdAt });
  }

  const oldReport = allEntries.find((entry) => entry.project.startsWith("API test ") &&
    entry.conversationUrl && typeof entry.promptOutcome === "string" && !parsePromptOutcome(entry.promptOutcome).ok);
  if (oldReport) {
    const fields = ["project", "members", "email", "demo", "repo", "problem", "impact", "original", "codex",
      "promptOutcome", "live", "additionalLinks", "socialPosts", "conversationUrl"];
    const oldPayload = Object.fromEntries(fields.map((field) => [field, oldReport[field]]));
    const replay = await send("/api/submissions", legacyParticipant, oldPayload);
    assert.equal(replay.status, 200);
    assert.deepEqual(await replay.json(), { id: oldReport.id, createdAt: oldReport.createdAt });
    const unrelated = await send("/api/submissions", otherParticipant, oldPayload);
    assert.equal(unrelated.status, 400);
    assert.match((await unrelated.json()).error, /Project summary/);
  }

  const draftOwner = { id: `draft-owner-${receipt.id}`, email: participant.email };
  const draftOtherUser = { id: `draft-other-${receipt.id}`, email: participant.email };
  const neverDrafted = { id: `no-first-draft-${receipt.id}`, email: participant.email };
  const draft = { project: `Unsubmitted draft ${receipt.id}`, members: [""], email: "partial@", additionalLinks: "partial-incomplete-link", conversationUrl: "https://chatgpt.com/c/", promptOutcome: "## Project summary\nPartial report" };
  const saveDraft = (user, version, values) => send("/api/draft", user, { version, draft: values }, "PUT");
  const getDraft = (user) => send("/api/draft", user);
  assert.equal((await getDraft(null)).status, 401);
  assert.equal((await saveDraft(null, 0, draft)).status, 401);
  assert.equal((await saveDraft(draftOwner, 0, { members: [42] })).status, 400);
  assert.equal((await saveDraft(draftOwner, 0, { project: "a".repeat(181) })).status, 400);
  const initialDraft = await getDraft(draftOwner);
  assert.match(initialDraft.headers.get("cache-control"), /no-store/);
  assert.deepEqual(await initialDraft.json(), { id: null, version: 0, draft: null });
  const savedDraft = await saveDraft(draftOwner, 0, draft);
  assert.equal(savedDraft.status, 200);
  const draftState = await savedDraft.json();
  assert.equal(typeof draftState.id, "string");
  assert.deepEqual(draftState, { id: draftState.id, version: 0, draft });
  assert.deepEqual(await (await getDraft(draftOwner)).json(), draftState);
  assert.deepEqual(await (await getDraft(draftOtherUser)).json(), { id: null, version: 0, draft: null });
  const sameName = await saveDraft(draftOtherUser, 0, draft);
  assert.equal(sameName.status, 200);
  const otherState = await sameName.json();
  assert.notEqual(otherState.id, draftState.id);
  assert.ok(!(await (await send("/api/submissions", organizer)).text()).includes(draft.project));
  assert.ok(!(await (await send("/api/submissions", judgeA)).text()).includes(draft.project));
  assert.ok(!(await (await send("/api/export", organizer)).text()).includes(draft.project));

  const failedSubmit = await send("/api/submissions", draftOwner, {
    ...submission, draftVersion: 0, draftId: draftState.id,
  });
  assert.equal(failedSubmit.status, 409);
  assert.deepEqual(await (await getDraft(draftOwner)).json(), draftState);

  const interveningAuthor = { ...participant, id: `intervening-${receipt.id}` };
  const intervening = await send("/api/submissions", interveningAuthor, { ...submission, project: `Submitted in between ${receipt.id}` });
  assert.equal(intervening.status, 201);
  const interveningReceipt = await intervening.json();
  const beforePromotion = (await (await send("/api/submissions", organizer)).json()).entries.filter((entry) => !entry.practiceOnly);
  assert.equal(beforePromotion.at(-1).id, interveningReceipt.id);
  const completedDraft = {
    ...submission, project: draft.project, repo: undefined, conversationUrl: codexConversationUrl,
    draftVersion: 0, draftId: draftState.id,
  };
  assert.equal((await send("/api/submissions", draftOtherUser, completedDraft)).status, 409);
  const [submittedDraft, racingSave] = await Promise.all([
    send("/api/submissions", draftOwner, completedDraft),
    saveDraft(draftOwner, 0, draft),
  ]);
  assert.equal(submittedDraft.status, 201);
  const submittedReceipt = await submittedDraft.json();
  assert.equal(submittedReceipt.id, draftState.id);
  const receiptPath = `/receipt/${submittedReceipt.id}`;
  const signedOut = await send(receiptPath, null);
  assert.equal(signedOut.status, 307);
  const signIn = new URL(signedOut.headers.get("location"), base);
  assert.equal(signIn.pathname, "/signin-with-chatgpt");
  assert.equal(signIn.searchParams.get("return_to"), receiptPath);

  const owned = await send(receiptPath, draftOwner);
  assert.equal(owned.status, 200);
  assert.match(owned.headers.get("cache-control"), /(?:^|[,\s])private(?:$|[,\s])/);
  assert.match(owned.headers.get("cache-control"), /(?:^|[,\s])no-store(?:$|[,\s])/);
  const ownedHtml = await owned.text();
  assert.ok(ownedHtml.includes(submittedReceipt.id));
  assert.ok(ownedHtml.includes(submittedReceipt.createdAt));
  assert.ok(!ownedHtml.includes("contact@example.test"));
  for (const [path, user] of [
    [receiptPath, draftOtherUser],
    [receiptPath, organizer],
    [`/receipt/${otherState.id}`, draftOtherUser],
    [`/receipt/${submittedReceipt.id.slice(0, -1)}`, draftOwner],
  ]) {
    const response = await send(path, user);
    assert.equal(response.status, 404);
    assert.match(response.headers.get("cache-control"), /(?:^|[,\s])no-store(?:$|[,\s])/);
    const html = await response.text();
    assert.ok(!html.includes(submittedReceipt.createdAt));
    assert.ok(!html.includes("contact@example.test"));
  }
  assert.ok(racingSave.status === 200 || racingSave.status === 409);
  assert.deepEqual(await (await getDraft(draftOwner)).json(), { id: null, version: 1, draft: null });
  assert.deepEqual(await (await getDraft(draftOtherUser)).json(), otherState);
  const afterPromotion = (await (await send("/api/submissions", organizer)).json()).entries.filter((entry) => !entry.practiceOnly);
  assert.equal(afterPromotion.at(-1).id, draftState.id);
  assert.equal(afterPromotion.at(-1).repo, "");
  assert.equal(afterPromotion.at(-1).conversationUrl, codexConversationUrl);
  const draftCsv = await (await send("/api/export", organizer)).text();
  assert.ok(draftCsv.includes(`"${draftState.id}","${submittedReceipt.createdAt}","${draft.project}","First member; Second member","contact@example.test","https://example.test/demo",""`));
  assert.deepEqual(afterPromotion.slice(0, -1), beforePromotion);
  assert.equal((await saveDraft(draftOwner, 0, draft)).status, 409);
  const nextSave = await saveDraft(draftOwner, 1, draft);
  assert.equal(nextSave.status, 200);
  const nextDraft = await nextSave.json();
  assert.notEqual(nextDraft.id, draftState.id);
  const retriedDraft = await send("/api/submissions", draftOwner, { ...completedDraft, repo: "  " });
  assert.equal(retriedDraft.status, 200);
  assert.deepEqual(await retriedDraft.json(), submittedReceipt);
  assert.deepEqual(await (await getDraft(draftOwner)).json(), nextDraft);

  const beforeFirstAutosave = await send("/api/submissions", neverDrafted, {
    ...submission, draftVersion: 0, project: `Submitted before first autosave ${receipt.id}`,
  });
  assert.equal(beforeFirstAutosave.status, 201);
  assert.equal((await saveDraft(neverDrafted, 0, draft)).status, 409);
  assert.deepEqual(await (await getDraft(neverDrafted)).json(), { id: null, version: 1, draft: null });
});

for (const [phase, url] of [
  ["rehearsal", process.env.JUDGING_REHEARSAL_TEST_URL],
  ["actual", process.env.JUDGING_ACTUAL_TEST_URL],
]) {
  test(`private ratings and manual advancement during ${phase}`, { skip: !url }, async () => {
    const organizerA = "organizer@example.test";
    const organizerB = "organizer-two@example.test";
    const participant = "participant@example.test";
    const judges = [organizerA, organizerB, ...(
      process.env.JUDGING_EXTRA_JUDGES?.split(",").map((email) => email.trim()).filter(Boolean) ?? []
    )];
    const rehearsalEntry = (project) => ({
      project,
      members: ["Example participant"],
      email: "contact@example.test",
      demo: "https://example.test/demo",
      repo: "https://example.test/repo",
      problem: "Problem",
      impact: "Impact",
      original: "Original work",
      codex: "Codex support",
      promptOutcome: technicalReport,
      conversationUrl,
    });
    async function request(path, email, body, origin) {
      const headers = {};
      if (email) {
        headers["oai-authenticated-user-id"] = `judging-test-${email}`;
        headers["oai-authenticated-user-email"] = email;
      }
      if (body !== undefined) headers["Content-Type"] = "application/json";
      if (origin) headers.Origin = origin;
      return previewFetch(new URL(path, url), {
        headers,
        method: body === undefined ? "GET" : path === "/api/submissions" ? "POST" : "PUT",
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    }
    const get = async (email) => (await request("/api/judging", email)).json();
    const update = (email, state, action, changes = {}, origin) => request("/api/judging", email, {
      phase: state.phase, round: state.round, version: state.version, action, ...changes,
    }, origin);
    const winners = (email, ids, ranked = true) => request("/api/winners", email, { ids, ranked });
    const practiceWinners = (email, state, ids, ranked = true) => update(email, state, "select-practice-winners", { ids, ranked });
    const confirm = (email, state, group, ids) => update(email, { ...state, round: 1 }, "confirm-finalists", { group, ids });
    const stars = (ids, value) => Object.fromEntries(ids.map((id) => [id, criterionScores(value)]));
    function csvRecord(csv, id) {
      const start = csv.indexOf(`\r\n"${id}","`);
      assert.ok(start >= 0);
      return csv.slice(start + 2).split(/\r\n"[\w-]+","[0-9]{4}-/)[0].trimEnd();
    }
    const entries = (await (await request("/api/submissions", organizerA)).json()).entries;
    assert.equal(entries.filter((entry) => entry.practiceOnly).length, phase === "rehearsal" ? 10 : 0);
    const votingEntries = phase === "rehearsal" ? entries.filter((entry) => entry.practiceOnly) : entries;
    const A = votingEntries.filter(({ group }) => group === "A").map(({ id }) => id);
    const B = votingEntries.filter(({ group }) => group === "B").map(({ id }) => id);
    const allChosen = [A[0], B[0], A[1]];
    assert.equal((await request("/api/judging", null)).status, 401);
    assert.equal((await request("/api/judging", participant)).status, 403);
    assert.equal((await request("/api/winners", null)).status, 401);
    assert.equal((await winners(participant, allChosen)).status, 403);
    const original = await get(organizerA);
    if (phase === "rehearsal") assert.equal((await update(organizerA, original, "reset")).status, 200);
    const a = await get(organizerA);
    const b = await get(organizerB);
    assert.equal(a.phase, phase);
    assert.equal(a.round, 1);
    assert.equal(a.submitted, 0);
    assert.equal(a.total, judges.length);
    assert.equal(a.complete, false);
    assert.deepEqual(a.eligibleIds, A);
    assert.deepEqual(b.eligibleIds, B);
    assert.equal(a.rankings, null);
    assert.equal(a.finalistIds, null);
    assert.deepEqual(a.confirmations, { A: null, B: null });
    assert.equal((await winners(organizerA, allChosen)).status, phase === "actual" ? 409 : 403);
    assert.equal((await update(organizerA, a, "save", { scores: {} }, "https://other.example.test")).status, 403);
    assert.equal((await update(organizerA, a, "save", { scores: stars([B[0]], 5) })).status, 400);
    assert.equal((await update(organizerA, a, "save", { scores: stars([A[0]], 6) })).status, 400);
    assert.equal((await update(organizerA, a, "submit", { scores: {} })).status, 400);
    assert.equal((await update(organizerA, a, "start-final", { ids: allChosen })).status, 409);
    assert.equal((await confirm(organizerA, a, "A", A.slice(0, 2))).status, 409);
    assert.equal((await confirm(participant, a, "A", A.slice(0, 2))).status, 403);
    if (judges.length > 2) assert.equal((await confirm(judges[2], a, "A", A.slice(0, 2))).status, 403);
    if (phase === "actual") {
      assert.equal((await update(organizerA, a, "reset")).status, 403);
      assert.equal((await request("/api/draft", participant, { version: 0, draft: {} })).status, 403);
      const late = rehearsalEntry(`Late entry ${crypto.randomUUID()}`);
      assert.equal((await request("/api/submissions", participant, late)).status, 403);
      const entry = entries.find(({ project }) => project.startsWith("Rehearsal slate growth "));
      if (entry) {
        const replay = await request("/api/submissions", participant, rehearsalEntry(entry.project));
        assert.equal(replay.status, 200);
        assert.deepEqual(await replay.json(), { id: entry.id, createdAt: entry.createdAt });
        const receipt = await request(`/receipt/${entry.id}`, participant);
        assert.equal(receipt.status, 200);
        const receiptHtml = await receipt.text();
        assert.ok(receiptHtml.includes(entry.id) && receiptHtml.includes(entry.createdAt));
      }
      const unchanged = (await (await request("/api/submissions", organizerA)).json()).entries;
      assert.deepEqual(unchanged, entries);
    }
    const partial = { [A[0]]: [null, ...criterionScores(3).slice(1)] };
    const saved = await update(organizerA, a, "save", { scores: partial });
    assert.equal(saved.status, 200, await saved.clone().text());
    assert.match(saved.headers.get("cache-control"), /no-store/);
    assert.equal((await saved.json()).saveOrder, 0);
    assert.deepEqual((await get(organizerA)).scores, partial);
    assert.deepEqual((await get(organizerB)).scores, {});
    assert.equal((await get(organizerB)).rankings, null);
    const newest = { [A[0]]: [5, ...criterionScores(null).slice(1)] };
    const [pagehideSave, inFlightSave] = await Promise.all([
      update(organizerA, a, "save", { scores: newest, saveOrder: 2 }),
      update(organizerA, a, "save", { scores: partial, saveOrder: 1 }),
    ]);
    assert.equal(pagehideSave.status, 200);
    assert.ok(inFlightSave.status === 200 || inFlightSave.status === 409);
    const ordered = await get(organizerA);
    assert.equal(ordered.saveOrder, 2);
    assert.deepEqual(ordered.scores, newest);
    const older = await update(organizerA, a, "save", { scores: partial, saveOrder: 1 });
    assert.equal(older.status, 409);
    assert.equal((await older.json()).code, "stale_score_save");
    assert.equal((await update(organizerA, a, "save", { scores: partial, saveOrder: 2 })).status, 409);
    assert.equal((await update(organizerA, a, "save", { scores: partial })).status, 409);
    assert.equal((await update(organizerA, a, "save", { scores: newest, saveOrder: 2 })).status, 200);
    assert.equal((await get(organizerB)).saveOrder, 0);
    const csvBefore = await (await request("/api/export", organizerB)).text();
    assert.match(csvBefore.split("\r\n")[0], /round1Total,finalRoundTotal$/);
    const realA = entries.find(({ group, practiceOnly }) => group === "A" && !practiceOnly);
    if (realA) assert.ok(csvRecord(csvBefore, realA.id).endsWith(',"",""'));

    const draftB = await update(organizerB, b, "save", { scores: stars([B[0]], 5) });
    assert.equal(draftB.status, 200);

    for (const [index, email] of judges.entries()) {
      const state = await get(email);
      const scores = stars(state.eligibleIds, email === organizerA ? 2 : 4);
      const submitted = await update(email, state, "submit", { scores, saveOrder: state.saveOrder + 1 });
      assert.equal(submitted.status, 200, await submitted.clone().text());
      const viewer = await get(email);
      assert.notEqual(viewer.rankings, null);
      assert.equal(viewer.complete, index === judges.length - 1);
      if (index === 0) {
        assert.deepEqual(viewer.rankings.A.find(({ id }) => id === A[0]), { id: A[0], score: 2 * criterionCount, judgeCount: 1 });
        assert.deepEqual(viewer.rankings.B.find(({ id }) => id === B[0]), { id: B[0], score: null, judgeCount: 0 });
        assert.equal((await get(organizerB)).rankings, null);
        assert.equal((await confirm(organizerA, viewer, "A", A.slice(0, 2))).status, 409);
        if (phase === "actual") {
          const csvA = await (await request("/api/export", organizerA)).text();
          const csvB = await (await request("/api/export", organizerB)).text();
          assert.ok(csvRecord(csvA, A[0]).endsWith(`,"${2 * criterionCount}",""`));
          assert.ok(csvRecord(csvA, B[0]).endsWith(',"",""'));
          assert.ok(csvRecord(csvB, A[0]).endsWith(',"",""'));
        }
      }
    }
    assert.equal((await update(organizerA, a, "save", { scores: partial })).status, 409);
    const results = await get(organizerA);
    assert.equal(results.rankings.A.length, A.length);
    assert.equal(results.rankings.B.length, B.length);
    const aJudges = (await Promise.all(judges.map(get))).filter((state) => state.group === "A").length;
    const aTotal = criterionCount * (2 + 4 * (aJudges - 1));
    assert.equal(results.rankings.A[0].score, aTotal);
    assert.equal(results.rankings.A[0].judgeCount, aJudges);
    assert.equal(results.rankings.B[0].score, 4 * criterionCount * (judges.length - aJudges));
    assert.equal(results.finalistIds, null);

    if (phase === "rehearsal") {
      const newProject = await request("/api/submissions", participant, rehearsalEntry(`Rehearsal slate growth ${crypto.randomUUID()}`));
      assert.equal(newProject.status, 201);
      const { id } = await newProject.json();
      const review = (await (await request("/api/submissions", organizerA)).json()).entries;
      const real = review.find((entry) => entry.id === id);
      assert.ok(real);
      assert.ok(!real.practiceOnly);
      assert.deepEqual(await get(organizerA), results);
      const organizer = real.group === "A" ? organizerA : organizerB;
      const current = await get(organizer);
      assert.equal((await update(organizer, current, "save", { scores: stars([id], 5) })).status, 400);
      assert.equal((await confirm(organizer, current, real.group, [id])).status, 400);
    }

    const picks = (group) => entries.filter((entry) => entry.group === group &&
      (phase === "actual" || entry.practiceOnly)).slice(0, 2).map(({ id }) => id);
    const aPicks = picks("A");
    const bPicks = picks("B");
    const shortlist = [...aPicks, ...bPicks];
    assert.equal((await confirm(organizerA, results, "A", bPicks)).status, 400);
    assert.equal((await confirm(organizerA, results, "A", [aPicks[0], aPicks[0]])).status, 400);
    assert.equal((await confirm(organizerA, { ...results, version: results.version + 1 }, "A", aPicks)).status, 409);
    if (phase === "rehearsal") {
      const first = await confirm(organizerA, results, "B", bPicks);
      assert.equal(first.status, 200, await first.clone().text());
      const pending = await first.json();
      assert.equal(pending.round, 1);
      assert.equal(pending.finalistIds, null);
      assert.deepEqual(pending.confirmations, { A: null, B: { ids: bPicks, confirmedByMe: true } });
      assert.deepEqual((await get(organizerB)).confirmations, { A: null, B: { ids: bPicks, confirmedByMe: false } });
      assert.equal((await confirm(organizerA, results, "B", [...bPicks].reverse())).status, 200);
      assert.equal((await confirm(organizerA, results, "B", bPicks.slice(0, 1))).status, 409);
      assert.equal((await confirm(organizerA, results, "A", aPicks)).status, 409);
      assert.equal((await confirm(organizerB, results, "B", bPicks)).status, 409);
      const second = await confirm(organizerB, results, "A", aPicks);
      assert.equal(second.status, 200, await second.clone().text());
    } else {
      const confirmations = await Promise.all([
        confirm(organizerA, results, "A", aPicks),
        confirm(organizerB, results, "B", bPicks),
      ]);
      for (const response of confirmations) assert.equal(response.status, 200, await response.clone().text());
      assert.equal((await confirm(organizerA, results, "A", aPicks)).status, 200);
      assert.equal((await confirm(organizerB, results, "A", aPicks)).status, 409);
    }
    for (const email of judges) {
      const state = await get(email);
      assert.equal(state.round, 2);
      assert.deepEqual(state.finalistIds, shortlist);
      assert.deepEqual([...state.eligibleIds].sort(), [...shortlist].sort());
      assert.deepEqual(state.scores, {});
      assert.equal(state.saveOrder, 0);
      assert.equal(state.rankings, null);
    }
    if (phase === "actual") {
      assert.equal((await winners(organizerA, allChosen)).status, 409);
      const betweenRounds = await (await request("/api/export", organizerA)).text();
      assert.ok(csvRecord(betweenRounds, A[0]).endsWith(`,"${aTotal}",""`));
    }
    const finalBallot = await get(organizerA);
    const threeFinalists = shortlist.slice(0, 3);
    assert.equal(finalBallot.practiceWinnerIds, null);
    assert.equal((await practiceWinners(organizerA, finalBallot, threeFinalists)).status, phase === "rehearsal" ? 409 : 403);
    assert.equal((await update(organizerA, finalBallot, "save", { scores: stars([shortlist[0]], 5) })).status, 400);
    const draftFinal = await update(organizerA, finalBallot, "save", { scores: { [shortlist[0]]: 1 }, saveOrder: 1 });
    assert.equal(draftFinal.status, 200);
    assert.deepEqual((await draftFinal.json()).scores, { [shortlist[0]]: 1 });
    assert.equal((await update(organizerA, finalBallot, "submit", { scores: { [shortlist[0]]: 1 } })).status, 400);
    assert.equal((await get(organizerB)).rankings, null);
    for (const [index, email] of judges.entries()) {
      const state = await get(email);
      const submitted = await update(email, state, "submit", {
        scores: Object.fromEntries(state.eligibleIds.map((id) => [id, email === organizerB ? 5 : 3])),
        saveOrder: state.saveOrder + 1,
      });
      assert.equal(submitted.status, 200, await submitted.clone().text());
      assert.equal((await get(organizerA)).complete, index === judges.length - 1);
      if (index === 0) {
        const partialFinal = await get(organizerA);
        assert.equal(partialFinal.rankings.A[0].score, 3);
        assert.equal(partialFinal.rankings.A[0].judgeCount, 1);
        assert.equal(partialFinal.canPublish, false);
        assert.equal(partialFinal.practiceWinnerIds, null);
        assert.equal((await practiceWinners(organizerA, partialFinal, threeFinalists)).status, phase === "rehearsal" ? 409 : 403);
        assert.equal((await get(organizerB)).rankings, null);
      }
    }
    const final = await get(organizerA);
    assert.equal(final.rankings.A[0].score, 5 + 3 * (judges.length - 1));
    assert.equal(final.rankings.A[0].judgeCount, judges.length);
    assert.equal(final.canPublish, phase === "actual");

    if (phase === "actual") {
      assert.equal(final.practiceWinnerIds, null);
      assert.equal((await practiceWinners(organizerA, final, threeFinalists)).status, 403);
      assert.equal((await practiceWinners(organizerA, { ...final, phase: "rehearsal" }, threeFinalists)).status, 409);
      assert.equal((await winners(organizerA, [A[0]])).status, 400);
      assert.equal((await winners(organizerA, [allChosen[0], allChosen[0], allChosen[1]])).status, 400);
      assert.equal((await winners(organizerA, [A[0], B[0], B[2]])).status, 400);
      assert.equal((await winners(organizerA, shortlist)).status, 400);
      assert.equal((await winners(organizerA, allChosen, false)).status, 400);
      assert.equal((await winners(organizerA, allChosen)).status, 200);
      const published = (ids, projectName) => ids.map((id, index) => ({
        project: projectName(entries.find((entry) => entry.id === id).project),
        place: index + 1,
      }));
      const publicResult = await (await request("/api/winners", participant)).json();
      assert.deepEqual(publicResult, { winners: published(allChosen, galleryProjectName), closed: true });
      const organizerResult = await (await request("/api/winners", organizerA)).json();
      assert.deepEqual(organizerResult, {
        winners: published(allChosen, (project) => project),
        ids: allChosen,
        ranked: true,
        closed: true,
      });
      const swapped = [allChosen[1], allChosen[0], allChosen[2]];
      assert.equal((await winners(organizerB, swapped)).status, 200);
      const swapResult = await (await request("/api/winners", participant)).json();
      assert.deepEqual(swapResult.winners, published(swapped, galleryProjectName));
      const csvAfter = await (await request("/api/export", organizerA)).text();
      assert.ok(csvAfter.includes(`,"${final.rankings.A[0].score}"\r\n`));
      assert.equal((await winners(organizerA, [])).status, 200);
    } else {
      assert.deepEqual(final.practiceWinnerIds, []);
      assert.equal((await practiceWinners(participant, final, threeFinalists)).status, 403);
      assert.equal((await practiceWinners(organizerA, final, shortlist)).status, 400);
      assert.equal((await practiceWinners(organizerA, final, [shortlist[0], shortlist[0], shortlist[1]])).status, 400);
      assert.equal((await practiceWinners(organizerA, final, threeFinalists, false)).status, 400);
      const eliminated = votingEntries.find(({ id }) => !shortlist.includes(id)).id;
      assert.equal((await practiceWinners(organizerA, final, [shortlist[0], shortlist[1], eliminated])).status, 400);
      const selected = await practiceWinners(organizerA, final, threeFinalists);
      assert.equal(selected.status, 200);
      const savedPractice = await selected.json();
      assert.deepEqual(savedPractice.practiceWinnerIds, threeFinalists);
      assert.equal(savedPractice.practiceWinnersRanked, true);
      assert.deepEqual((await get(organizerB)).practiceWinnerIds, threeFinalists);
      assert.equal((await request("/api/judging", participant)).status, 403);
      if (judges.length > 2) {
        assert.equal((await get(judges[2])).practiceWinnerIds, null);
        assert.equal((await get(judges[2])).practiceWinnersRanked, false);
        assert.equal((await practiceWinners(judges[2], final, [])).status, 403);
      }
      const swapped = [threeFinalists[1], threeFinalists[0], threeFinalists[2]];
      assert.equal((await practiceWinners(organizerB, final, swapped)).status, 200);
      assert.deepEqual((await get(organizerA)).practiceWinnerIds, swapped);
      const changed = shortlist.slice(1, 4);
      assert.equal((await practiceWinners(organizerB, final, changed)).status, 200);
      assert.deepEqual((await get(organizerA)).practiceWinnerIds, changed);
      assert.equal((await practiceWinners(organizerA, final, [])).status, 200);
      assert.deepEqual((await get(organizerB)).practiceWinnerIds, []);
      assert.equal((await practiceWinners(organizerA, final, threeFinalists)).status, 200);
      assert.equal((await winners(organizerA, shortlist)).status, 403);
      assert.deepEqual(await (await request("/api/winners", participant)).json(), { winners: [], closed: false });
      const csvAfter = await (await request("/api/export", organizerA)).text();
      assert.equal(csvAfter.split("\r\n").filter((line) => /,"[AB]",/u.test(line)).every((line) => line.endsWith(',"",""')), true);
      assert.equal((await update(organizerA, final, "reset")).status, 200);
      const reset = await get(organizerA);
      assert.equal(reset.round, 1);
      assert.equal(reset.version, final.version + 1);
      assert.equal(reset.practiceWinnerIds, null);
      assert.deepEqual(reset.scores, {});
      assert.equal((await practiceWinners(organizerA, final, threeFinalists)).status, 409);
      assert.equal((await update(organizerA, final, "save", { scores: {} })).status, 409);
    }
  });
}

const multiPoolUrl = process.env.JUDGING_MULTI_TEST_URL;

test("three pools with separate organizers complete rehearsal independently of official submissions", { skip: !multiPoolUrl }, async () => {
  const judges = ["judge-a@example.test", "judge-b@example.test", "judge-c@example.test"];
  const firstOrganizer = "organizer@example.test";
  const secondOrganizer = "organizer-two@example.test";
  const participant = "participant@example.test";
  async function request(path, email, body) {
    return previewFetch(new URL(path, multiPoolUrl), {
      headers: {
        "oai-authenticated-user-id": `multi-test-${email}`,
        "oai-authenticated-user-email": email,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      method: body === undefined ? "GET" : path === "/api/submissions" ? "POST" : "PUT",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
  async function get(email) {
    const response = await request("/api/judging", email);
    assert.equal(response.status, 200);
    return response.json();
  }
  function update(email, state, action, changes = {}) {
    const { phase, round, version } = state;
    return request("/api/judging", email, { action, phase, round, version, ...changes });
  }

  const organizer = await get(firstOrganizer);
  const capabilities = await get(secondOrganizer);
  assert.deepEqual(capabilities.activeGroups, ["A", "B", "C"]);
  assert.equal(organizer.canRate, false);
  assert.equal(capabilities.canRate, false);
  assert.equal(organizer.phase, "rehearsal");
  assert.equal((await update(firstOrganizer, organizer, "reset")).status, 200);

  const actualSubmission = await request("/api/submissions", participant, {
    project: `Official entry ${crypto.randomUUID()}`, members: ["Contributor"], email: participant,
    demo: "https://example.test/demo", problem: "Problem", impact: "Impact", original: "Original work",
    codex: "Codex support", promptOutcome: technicalReport, conversationUrl,
  });
  assert.equal(actualSubmission.status, 201);
  const { id } = await actualSubmission.json();

  const pools = new Map();
  for (const [index, judge] of judges.entries()) {
    const state = await get(judge);
    assert.equal(state.group, ["A", "B", "C"][index]);
    assert.ok(state.eligibleIds.length >= 3);
    assert.ok(!state.eligibleIds.includes(id));
    pools.set(state.group, state.eligibleIds);
    const scores = Object.fromEntries(state.eligibleIds.map((entry) => [entry, criterionScores(4)]));
    assert.equal((await update(judge, state, "submit", { scores })).status, 200);
  }
  const roundOne = await get(firstOrganizer);
  assert.equal(roundOne.complete, true);
  assert.equal(roundOne.total, 3);
  assert.deepEqual(Object.keys(roundOne.rankings), ["A", "B", "C"]);
  assert.equal(roundOne.rankings.C[0].score, 4 * criterionCount);

  const picks = (group) => pools.get(group).slice(0, 1);
  const confirm = (who, group, ids) => update(who, roundOne, "confirm-finalists", { group, ids });
  assert.equal((await confirm(firstOrganizer, "A", pools.get("A").slice(0, 3))).status, 400);
  assert.equal((await confirm(firstOrganizer, "C", picks("C"))).status, 200);
  assert.equal((await confirm(firstOrganizer, "A", picks("A"))).status, 200);
  assert.equal((await get(firstOrganizer)).round, 1);
  assert.equal((await confirm(firstOrganizer, "B", picks("B"))).status, 409);
  assert.equal((await confirm(secondOrganizer, "B", picks("B"))).status, 200);
  const finalists = ["A", "B", "C"].flatMap(picks);

  for (const judge of judges) {
    const state = await get(judge);
    assert.equal(state.round, 2);
    assert.deepEqual(state.finalistIds, finalists);
    assert.deepEqual([...state.eligibleIds].sort(), [...finalists].sort());
    const scores = Object.fromEntries(state.eligibleIds.map((entry) => [entry, 4]));
    assert.equal((await update(judge, state, "submit", { scores })).status, 200);
  }
  const final = await get(secondOrganizer);
  assert.equal(final.complete, true);
  assert.equal(final.rankings.C[0].score, 12);
  assert.equal(final.canPublish, false);
  assert.equal((await update(secondOrganizer, final, "select-practice-winners", { ids: finalists, ranked: true })).status, 400);
  const selected = finalists.slice(0, 2).reverse();
  const unconfirmed = await update(secondOrganizer, final, "select-practice-winners", { ids: selected, ranked: false });
  assert.equal(unconfirmed.status, 400);
  assert.equal((await unconfirmed.json()).error, "Confirm the practice winner ranking before saving.");
  assert.equal((await update(secondOrganizer, final, "select-practice-winners", { ids: selected, ranked: true })).status, 200);
  assert.deepEqual((await get(firstOrganizer)).practiceWinnerIds, selected);
  const publicWinners = await request("/api/winners", participant);
  assert.deepEqual(await publicWinners.json(), { winners: [], closed: false });
});
