# Codex Hackathon Kit

Run a hackathon with a submission portal, private judging and an organizer-managed results page. Participants can save drafts, submit a technical report, and reopen their receipts. Organizers can review entries, export CSV, and publish the selected winners.

## Start with Codex

Paste this into an interactive Codex session from the workspace where you want the new event directory. Codex needs access to the template repository. To use `codex exec`, provide the event decisions in the prompt and resume the same event copy in a separate, explicitly approved run for deployment. If a native tool needs interactive approval or sign-in, continue in Sites-enabled interactive Codex.

```text
Use https://github.com/maksymilian-majer/codex-hackathon-kit as the template for a new hackathon. Copy its tracked source into a new empty directory and start a fresh Git repository with no copied history or upstream remote. Preserve the template. Read the new copy's AGENTS.md and follow setup-hackathon.

Interview me in my language. Propose the deadline and time zone, expected number of projects, judging groups, reviews per judge, finalist count, winners and rules. Show me the plan and acceptance checks before you configure anything.

Configure the event, open a local preview, and follow rehearse-hackathon with synthetic data in an isolated copy. Show the results and ask me to approve the Sites registration, source push and owner-only deployment. After approval, follow deploy-hackathon through a verified ChatGPT Site URL. Keep access owner-only. If Sites tools or authorization are missing, give me steps to resume the same event copy and any existing Site in Sites-enabled Codex.
```

## Configure an event

Edit [hackathon.config.ts](hackathon.config.ts) in the event copy. Set the name, description, rules, team size, four judging criteria, and optionally public organizer contacts. Set an ISO deadline with its UTC offset and an IANA display time zone. Set the number of judging groups, finalists per group, and winners. Check that the time zone and offset describe the intended date, including daylight saving time.

Estimate entries in **projects**. Projects and judges are each assigned round-robin across groups. For 30 projects, two groups, and four judges, each judge reviews roughly 15 projects in round one, and each project receives two reviews. Three finalists per group yields up to six final projects per judge. Each group needs a judge. Plan for enough finalists to select the configured number of winners. Freeze the number of groups and judge roster before scoring.

Set comma-separated `ORGANIZER_EMAILS` and `JUDGE_EMAILS` in the runtime environment. Order the judge roster to interleave experience across groups. If there are multiple active groups, plan for at least two distinct organizer accounts to confirm finalists. Keep role rosters out of tracked source. An account can be both an organizer and a judge.

## Local preview

Use Node.js 24 LTS. Create `.dev.vars` in the event checkout before building. Start with the synthetic values from [.env.example](.env.example). Keep the file ignored by Git.

```sh
npm run install:ci
npm run lint
npm test
npm run build
npm run db:local
npm run dev
```

The development server prints the loopback URL. Open `/signin-with-chatgpt?return_to=/` to use the portable development identity `seedy@sites.test`. With the example role values, that identity is an organizer and can use participant preview at `/preview`. `npm run db:local` uses the generated Worker configuration and applies pending migrations to the local database. Running it again skips already applied migrations.

`npm start` previews the built Worker with local D1. The built Worker relies on hosted identity. The portable UI roster above is for browser preview. For automated checks, set up the separate synthetic rosters and databases in [rehearse-hackathon](.agents/skills/rehearse-hackathon/SKILL.md).

## Run the event

- **Submissions.** Participants use `/` and can reopen a receipt while signed in to the same account. Judges use `/judging` and organizers use `/results`. Rehearsal before the deadline uses fictional projects. Official scoring uses submitted projects after the deadline.
- **First round.** Each judge scores the projects in their group on four criteria and submits their scorecard. Every eligible judge must submit before organizers can confirm finalists.
- **Final round.** Organizers confirm finalists in every active group. With two or more active groups, at least two distinct organizers must confirm overall. Every judge scores every finalist. An organizer then selects and publishes exactly the configured number of winners.

For hosting, follow [deploy-hackathon](.agents/skills/deploy-hackathon/SKILL.md). After the organizer approves the owner-only deployment, use the Sites workflow to configure D1 and role secrets, apply migrations, and return the deployed URL. Sharing that Site with participants or judges is a separate step.
