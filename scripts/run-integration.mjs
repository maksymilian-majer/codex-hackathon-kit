import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const npm = process.env.npm_execpath;
if (!npm) throw new Error("Run this fixture with npm run test:integration.");

const project = fileURLToPath(new URL("../", import.meta.url));
const fixture = await mkdtemp(join(tmpdir(), "hackathon-integration-"));
const configPath = join(fixture, "hackathon.config.ts");
const env = {
  ...process.env,
  CHOKIDAR_USEPOLLING: "1",
  FORCE_COLOR: "0",
  CI: "1",
  SITES_RUNTIME_ROOT: join(fixture, ".sites-runtime"),
};
for (const name of Object.keys(env)) {
  if (
    /^(?:GALLERY_TEST_|SUBMISSIONS_TEST_|JUDGING_)/u.test(name) ||
    [
      "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_API_KEY", "ORGANIZER_EMAILS", "JUDGE_EMAILS",
      "WRANGLER_LOG_PATH", "WRANGLER_REGISTRY_PATH", "MINIFLARE_REGISTRY_PATH",
    ].includes(name)
  ) {
    delete env[name];
  }
}

const options = { cwd: fixture, env, stdio: "inherit", timeout: 180_000 };
const organizers = ["organizer@example.test", "organizer-two@example.test"];
const extraJudges = ["judge-a@example.test", "judge-b@example.test"];
const defaultJudges = [...organizers, ...extraJudges];

function runScript(name) {
  execFileSync(process.execPath, [npm, "run", name], options);
}

async function startWorker(judges) {
  await writeFile(join(fixture, "dist/server/.dev.vars"), [
    `ORGANIZER_EMAILS=${organizers.join(",")}`,
    `JUDGE_EMAILS=${judges.join(",")}`,
  ].join("\n"));
  const worker = spawn(process.execPath, [
    "--import", "./scripts/sites-env.mjs", "./node_modules/wrangler/bin/wrangler.js",
    "dev", "--config", "dist/server/wrangler.json", "--local", "--persist-to", ".wrangler/state",
    "--ip", "127.0.0.1", "--port", "0", "--inspector-port", "0",
  ], { ...options, stdio: ["ignore", "pipe", "inherit"] });
  const exited = once(worker, "exit");
  let output = "";
  try {
    const url = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Local Worker did not start within 45 seconds.")), 45_000);
      worker.stdout.on("data", (chunk) => {
        output = (output + chunk).slice(-16_384);
        const url = output.match(/Ready on (http:\/\/127\.0\.0\.1:[1-9]\d*)/u)?.[1];
        if (url) {
          clearTimeout(timeout);
          resolve(url);
        }
      });
      exited.then(([code]) => {
        clearTimeout(timeout);
        reject(new Error(`Local Worker exited with status ${code}.\n${output}`));
      }, (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
    return { worker, url, exited, getOutput: () => output };
  } catch (error) {
    worker.kill();
    await exited.catch(() => {});
    throw error;
  }
}

async function runTests(judges, tests, patterns) {
  const { worker, url, exited, getOutput } = await startWorker(judges);
  try {
    await new Promise((resolve, reject) => {
      const testEnv = { ...env, JUDGING_EXTRA_JUDGES: extraJudges.join(",") };
      for (const test of tests) testEnv[test] = url;
      const runner = spawn(process.execPath, [
        "--test", "--test-concurrency=1", ...patterns.map((pattern) => `--test-name-pattern=${pattern}`),
        "tests/gallery.test.mjs", "tests/submissions.test.mjs",
      ], { ...options, env: testEnv, timeout: 120_000 });
      runner.on("error", reject);
      runner.once("exit", (code, signal) => {
        if (code === 0) resolve();
        else reject(new Error(`Integration tests exited with ${signal ?? `status ${code}`}.\n${getOutput()}`));
      });
    });
  } finally {
    worker.kill();
    await exited;
  }
}

try {
  function listFiles(...args) {
    return execFileSync("git", ["ls-files", "-z", ...args], { cwd: project })
      .toString().split("\0").filter(Boolean);
  }
  const deleted = new Set(listFiles("--deleted"));
  for (const file of new Set(listFiles("--cached", "--others", "--exclude-standard"))) {
    if (file === "node_modules" || deleted.has(file)) continue;
    await mkdir(dirname(join(fixture, file)), { recursive: true });
    await copyFile(join(project, file), join(fixture, file));
  }
  await symlink(join(project, "node_modules"), join(fixture, "node_modules"), "junction");
  await writeFile(join(fixture, ".openai/hosting.json"), JSON.stringify({ d1: "DB", r2: null }));
  const config = await readFile(configPath, "utf8");

  function setFixtureConfig({ closed = false, threeGroups = false } = {}) {
    // The two-pool run keeps the template policies and changes only the clock.
    const deadline = new Date(Date.now() + (closed ? -1 : 1) * 86_400_000).toISOString();
    let source = config.replace(/submissionDeadline: "[^"]+"/u, `submissionDeadline: "${deadline}"`);
    if (threeGroups) {
      source = source.replace(/groupCount: \d+/u, "groupCount: 3")
        .replace(/finalistsPerGroup: \d+/u, "finalistsPerGroup: 2")
        .replace(/winnerCount: \d+/u, "winnerCount: 2")
        .replace(/galleryOpenBeforeDeadline: false/u, "galleryOpenBeforeDeadline: true")
        .replace(/maxSubmissionsPerUser: \d+/u, "maxSubmissionsPerUser: 1")
        .replace(/^    \{ label: "Use of Codex".*\n/mu, "");
    }
    return writeFile(configPath, source);
  }

  await setFixtureConfig();
  runScript("build");
  runScript("db:local");
  await runTests(defaultJudges, [
    "SUBMISSIONS_TEST_URL", "JUDGING_REHEARSAL_TEST_URL",
  ], ["authenticated submission", "manual advancement during rehearsal"]);
  await runTests(defaultJudges, ["GALLERY_TEST_URL"], ["gallery follows"]);

  await setFixtureConfig({ closed: true });
  runScript("build");
  await runTests(defaultJudges, ["JUDGING_ACTUAL_TEST_URL"], ["manual advancement during actual"]);

  await setFixtureConfig({ threeGroups: true });
  runScript("build");
  await rm(join(fixture, ".wrangler/state"), { recursive: true, force: true });
  runScript("db:local");
  await runTests([...extraJudges, "judge-c@example.test"], ["JUDGING_MULTI_TEST_URL", "GALLERY_TEST_URL"], ["three pools", "gallery follows"]);
} finally {
  await rm(fixture, { recursive: true, force: true });
}
