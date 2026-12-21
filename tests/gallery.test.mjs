import assert from "node:assert/strict";
import { test } from "node:test";
import { projectForGallery, winnersForGallery } from "../app/api/gallery/projection.ts";
import { hackathonConfig } from "../hackathon.config.ts";

test("gallery projects use an explicit field allowlist and remove contact details", () => {
  const project = projectForGallery({
    id: "private-id", userId: "private-user", status: "submitted", createdAt: "2000-01-01",
    project: "**Checklist Builder** owner@example.com",
    members: ["Ada Lovelace <ada@example.com>", "@hidden", "Grace Hopper +1 (415) 555-2671"],
    problem: "Workshop teams prepare material lists.\n\n[Workflow overview](https://internal.example.com)\nEmail: owner@example.com\nCall +1 (415) 555-2671.\nHidden at alice [at] example [dot] com.",
    demo: "https://demo.example.com/watch?v=launch",
    repo: "https://github.com/example/internal",
    email: "private@example.com", socialPosts: "https://example.com/social", promptOutcome: "Private report",
  });
  assert.deepEqual(Object.keys(project), ["name", "teamNames", "description", "demoUrl"]);
  assert.equal(project.name, "Checklist Builder");
  assert.deepEqual(project.teamNames, ["Ada Lovelace", "Grace Hopper"]);
  assert.match(project.description, /^Workshop teams prepare material lists\./);
  assert.match(project.description, /Workflow overview/);
  assert.doesNotMatch(JSON.stringify(project), /@|internal\.example|2671|\[at\]|Private report|private-id/);
  assert.equal(project.demoUrl, "https://demo.example.com/watch?v=launch");
});

test("gallery demo links reject source repositories, private chats, and credential or contact data", () => {
  for (const demo of [
    "https://github.com/example/repo", "https://gitlab.com/example/repo", "https://git.example.com/demo.git",
    "https://chatgpt.com/c/private", "https://chatgpt.com/s/cx_0123456789abcdef0123456789abcdef",
    "https://alice:secret@demo.example.com/run", "https://demo.example.com/run?access_token=secret",
    "https://demo.example.com/run?email=private%40example.com", "https://demo.example.com/private%40example.com",
    "https://demo.example.com/run#private%40example.com", "https://demo.example.com/run?contact=private",
    "https://localhost/run", "http://demo.example.com/run", "not a URL",
  ]) assert.equal(projectForGallery({ demo }).demoUrl, null, demo);
  assert.equal(projectForGallery({
    demo: "https://code.example.com/internal",
    repo: "https://code.example.com/internal",
  }).demoUrl, null);
  assert.equal(projectForGallery({ demo: "https://example.github.io/demo/" }).demoUrl, "https://example.github.io/demo/");
});

test("gallery fallbacks are plain text and lengthy descriptions are concise", () => {
  assert.deepEqual(projectForGallery({ project: "private@example.com", members: null, problem: "" }), {
    name: "Hackathon project", teamNames: [], description: "No project description provided.", demoUrl: null,
  });
  const result = projectForGallery({ problem: "Volunteers organize workshops. ".repeat(100) });
  assert.ok(result.description.length <= 280);
  assert.match(result.description, /^Volunteers organize workshops\./);
  assert.ok(result.description.endsWith("…"));
});

test("gallery podium joins by ID and preserves published places across equal display names", () => {
  const entries = [
    { id: "alpha", project: "Checklist Builder alpha@example.com", demo: "https://demo.example.com/alpha" },
    { id: "beta", project: "Checklist Builder beta@example.com", demo: "https://demo.example.com/beta" },
    { id: "gamma", project: "Private demo", demo: "https://github.com/example/private", repo: "https://example.com/repo" },
    { id: "delta", project: "Fourth project", demo: "https://demo.example.com/delta" },
  ];
  assert.deepEqual(winnersForGallery(entries, ["beta", "alpha", "gamma", "delta"], true), [
    { project: "Checklist Builder", place: 1, demoUrl: "https://demo.example.com/beta" },
    { project: "Checklist Builder", place: 2, demoUrl: "https://demo.example.com/alpha" },
    { project: "Private demo", place: 3, demoUrl: null },
    { project: "Fourth project", place: 4, demoUrl: "https://demo.example.com/delta" },
  ]);
  assert.deepEqual(winnersForGallery(entries, ["gamma", "alpha", "alpha", "missing"], false), [
    { project: "Private demo", demoUrl: null },
    { project: "Checklist Builder", demoUrl: "https://demo.example.com/alpha" },
  ]);
});

const previewUrl = process.env.GALLERY_TEST_URL;

test("gallery follows the opening policy and submissions enforce the account cap", { skip: !previewUrl }, async () => {
  const base = new URL(previewUrl);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "Use a disposable local Worker fixture");
  async function request(path, user, method = "GET", data) {
    const headers = { Connection: "close" };
    if (user) {
      headers["oai-authenticated-user-id"] = user.id;
      headers["oai-authenticated-user-email"] = user.email;
    }
    if (data !== undefined) headers["Content-Type"] = "application/json";
    return fetch(new URL(path, base), {
      headers,
      method,
      body: data === undefined ? undefined : JSON.stringify(data),
      signal: AbortSignal.timeout(15000),
    });
  }

  const organizer = { id: "gallery-organizer", email: "organizer@example.test" };
  const participant = { id: `gallery-${crypto.randomUUID()}`, email: "participant@example.test" };
  // Use letters so synthetic names cannot look like phone numbers to the gallery sanitizer.
  const suffix = crypto.randomUUID().replace(/\d/g, (digit) => "ghijklmnop"[Number(digit)]);
  const draftName = `Gallery draft ${suffix}`;
  const name = `Gallery fixture ${suffix}`;
  const denied = await request("/api/gallery");
  assert.equal(denied.status, 401);
  assert.equal(denied.headers.get("cache-control"), "private, no-store");
  assert.equal("projects" in await denied.json(), false);

  const draft = await request("/api/draft", participant, "PUT", { version: 0, draft: { project: draftName } });
  assert.equal(draft.status, 200);
  const scope = await draft.json();
  const firstView = await request("/api/gallery", participant);
  assert.equal(firstView.status, 200);
  assert.ok(!(await firstView.json()).projects.some((entry) => entry.name === draftName));

  const directSubmission = {
    project: `${name} project.owner@example.com`,
    members: ["Ada Lovelace <ada@example.com>"],
    email: "gallery.private@example.com",
    demo: "https://demo.example.com/run",
    repo: "https://github.com/example/gallery-repo",
    problem: "Workshop volunteers use one checklist. [See the internal guide](https://docs.example.com/internal).",
    impact: "Private impact statement",
    original: "Private originality statement",
    codex: "Private Codex notes",
    promptOutcome: "## Project summary\nExample output.\n## Working code\nSecret technical narrative.",
    additionalLinks: "https://example.com/private-extra",
    socialPosts: "https://example.com/private-social",
    conversationUrl: "https://chatgpt.com/share/123e4567-e89b-12d3-a456-426614174000",
  };
  const submission = { ...directSubmission, draftVersion: scope.version, draftId: scope.id };
  const submitted = await request("/api/submissions", participant, "POST", submission);
  assert.equal(submitted.status, 201, await submitted.clone().text());
  const receipt = await submitted.json();
  const response = await request("/api/gallery", participant);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const { projects } = await response.json();
  const galleryItem = projects.find((entry) => entry.name === name);
  if (hackathonConfig.galleryOpenBeforeDeadline) {
    assert.deepEqual(galleryItem, {
      name,
      teamNames: ["Ada Lovelace"],
      description: "Workshop volunteers use one checklist. See the internal guide.",
      demoUrl: submission.demo,
    });
    assert.ok(projects.every((entry) => Object.keys(entry).sort().join(",") === "demoUrl,description,name,teamNames"));
    assert.ok(!projects.some((entry) => entry.name === draftName || entry.name.startsWith("[Demo] ")));
    assert.doesNotMatch(JSON.stringify(galleryItem), /@|github|docs\.example|private-extra|private-social|technical narrative/);
  } else {
    assert.deepEqual(projects, []);
    const page = await request("/gallery", participant);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /The project gallery opens after the submission deadline/);
    assert.ok(!html.includes(name));
  }

  const review = await request("/api/submissions", organizer);
  assert.equal(review.status, 200);
  const original = (await review.json()).entries.find((entry) => entry.id === receipt.id);
  assert.equal(original.project, submission.project);
  assert.equal(original.email, submission.email);
  assert.equal(original.repo, submission.repo);
  assert.equal(original.promptOutcome, submission.promptOutcome);
  assert.deepEqual((await (await request("/api/gallery", organizer)).json()).projects, projects);

  const cap = hackathonConfig.maxSubmissionsPerUser;
  const attempts = await Promise.all(Array.from({ length: cap }, (_, index) =>
    request("/api/submissions", participant, "POST", { ...directSubmission, project: `${name} ${index}` }),
  ));
  assert.equal(attempts.filter(({ status }) => status === 201).length, cap - 1);
  const rejected = attempts.filter(({ status }) => status !== 201);
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].status, 409);
  assert.match((await rejected[0].json()).error, /You can submit up to/);

  const currentDraft = await (await request("/api/draft", participant)).json();
  const saved = await request("/api/draft", participant, "PUT", {
    version: currentDraft.version, draft: { project: draftName },
  });
  assert.equal(saved.status, 200);
  const nextDraft = await saved.json();
  const promotion = await request("/api/submissions", participant, "POST", {
    ...directSubmission, project: draftName, draftVersion: nextDraft.version, draftId: nextDraft.id,
  });
  assert.equal(promotion.status, 409);
  assert.match((await promotion.json()).error, /Any saved draft is still available/);

  const retry = await request("/api/submissions", participant, "POST", submission);
  assert.equal(retry.status, 200);
  assert.deepEqual(await retry.json(), receipt);
  assert.deepEqual(await (await request("/api/draft", participant)).json(), nextDraft);
});
