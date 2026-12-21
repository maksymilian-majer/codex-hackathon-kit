# Codex Hackathon Kit

An independently developed kit for running hackathons with Codex and hosting the submission portal on ChatGPT Sites.

Run a hackathon with a submission portal, private judging and an organizer-managed results page. Participants can save drafts, submit a technical report, and reopen their receipts. Organizers can review entries, export CSV, and publish the selected winners.

## Install the Codex plugin

Use a current Codex CLI. While this GitHub repository is private, install with repository access and working GitHub SSH credentials.

```sh
codex plugin marketplace add git@github.com:maksymilian-majer/codex-hackathon-kit.git
codex plugin add codex-hackathons@codex-hackathons
```

Once the repository is public, you can add its marketplace over HTTPS and run the same plugin install command.

```sh
codex plugin marketplace add https://github.com/maksymilian-majer/codex-hackathon-kit.git
codex plugin add codex-hackathons@codex-hackathons
```

If you already have the kit checked out, run `codex plugin marketplace add .` from its root, then install the plugin with the second command above. You can install the plugin once and start in a different workspace.

## Start with Codex

For a new event, open Codex in an empty workspace where the new event directory can be created:

```sh
mkdir hackathon-workspace
cd hackathon-workspace
codex
```

Then enter:

```text
$codex-hackathons:organize-hackathon Help me set up a new hackathon.
```

For an existing event, open Codex in its checkout. If you have only a Site ID or URL, include it in the prompt:

```text
$codex-hackathons:organize-hackathon Help me prepare to launch my existing hackathon at <Site URL>.
```

The wizard helps you configure the event, rehearse with synthetic projects, and deploy after approval. New Sites start owner-only. Existing Sites keep their audience. It also guides sharing, judging, publishing results and closeout. Deployment requires Sites-enabled Codex.

If you have the kit checkout and want to skip plugin installation, open Codex there and enter:

```text
Read AGENTS.md. Follow the organizer workflow to set up a new hackathon in a separate event copy.
```

## Configure an event

To customize the artwork, place your files in `public/` and set `branding.heroImage`, `branding.mark`, and `branding.favicon` in [hackathon.config.ts](hackathon.config.ts) to their paths, such as `/event-hero.webp`. Set `branding.label` to the text beside the mark. Use an empty string to omit any of these elements.

Keep [HACKATHON-CHECKLIST.md](HACKATHON-CHECKLIST.md) in each event checkout. The wizard updates confirmed decisions and verified checks from setup through closeout, and records the next action when something still needs manual verification or is blocked. Keep private role addresses, secret values, personal data and live Site identifiers out of that file.

The kit is a template. Edit [hackathon.config.ts](hackathon.config.ts) in the event copy. Set the name, description, rules, team size, one or more judging criteria, and optionally public organizer contacts. Set an ISO deadline with its UTC offset and an IANA display time zone. Set the number of judging groups, finalists per group, and winners. Check that the time zone and offset describe the intended date, including daylight saving time. For prizes, list shared benefits in `winnerPrizes.common` and optional amount or detail under each rank in `winnerPrizes.perPlace`. Source settings take effect on a hosted Site after you rebuild and redeploy that Site.

Set `maxSubmissionsPerUser` to a positive integer to cap submitted projects per signed-in account. The default is three. Saving drafts and retrying an unchanged submission leave the count unchanged. Set `galleryOpenBeforeDeadline` to `true` if signed-in attendees should see submitted projects before the cutoff. By default the project gallery opens at the submission deadline.

Estimate entries in **projects**. Projects and judges are each assigned round-robin across groups. For 30 projects, two groups, and four judges, each judge reviews roughly 15 projects in round one, and each project receives two reviews. Three finalists per group yields up to six final projects per judge. Each group needs a judge. Plan for enough finalists to select the configured number of winners. Freeze the number of groups and judge roster before scoring. Keep the criteria and their order fixed once scoring starts because ratings are stored by position.

Set comma-separated `ORGANIZER_EMAILS` and `JUDGE_EMAILS` in runtime settings. The app trims, lowercases and deduplicates addresses before assigning judges by order to A, B, C and so on. With three groups, enter judges in A1, B1, C1, A2, B2, C2 order to put two in each group. Each group that receives projects needs at least one judge. Multiple active groups need two distinct organizers to confirm finalists.

Sites sharing controls who can open the Site. Intended organizers and judges need both access and the matching role. Add the owner's signed-in address to `ORGANIZER_EMAILS` only if the owner will organize. For a hosted role-only change, redeploy the current saved version of the same Site after approval, then verify the new roles and access. See the [roster and launch checks](plugins/codex-hackathons/skills/organize-hackathon/references/roles-and-readiness.md) for group validation and launch readiness.

## Hosting and authentication

Deploy the app behind ChatGPT Sites authentication. The app trusts the `oai-authenticated-user-*` identity headers supplied by Sites when it authorizes participant, judge and organizer requests. Keep standalone Wrangler previews on loopback. Any other hosting setup requires a trusted authentication layer that strips incoming client-supplied identity headers and writes verified identity headers. Restrict access to the Worker so every public request passes through that layer.

## Local preview

Use Node.js 24 LTS. Create `.dev.vars` in the event checkout before building. Start with the synthetic values from [.env.example](.env.example). Keep the file ignored by Git.

```sh
npm run install:ci
npm run lint
npm run typecheck
npm test
npm run build
npm run db:local
npm run dev
```

The development server prints the loopback URL. Open `/signin-with-chatgpt?return_to=/` to use the portable development identity `seedy@sites.test`. With the example role values, that identity is an organizer and can use participant preview at `/preview`. `npm run db:local` uses the generated Worker configuration and applies pending migrations to the local database. Running it again skips already applied migrations.

`npm start` previews the built Worker with local D1. The built Worker relies on hosted identity. The portable UI roster above is for browser preview. Run `npm run test:integration` for the template’s automated Worker checks with synthetic identities and temporary local databases. To check a custom event, see [rehearse-hackathon](.agents/skills/rehearse-hackathon/SKILL.md).

## Run the event

- **Submissions.** Participants start at `/submit` and can reopen a receipt while signed in to the same account. Signed-in attendees can browse submitted projects in `/gallery` after the deadline by default and see the podium once winners are published. Judges and organizers start at `/judging`, and `/results` is the restricted review and results view. Before the deadline, judges can review fictional rehearsal projects and organizers can also review submitted projects. Official scoring uses submitted projects after the deadline.
- **First round.** Each judge scores the projects in their group on the configured criteria and submits their scorecard. Every eligible judge must submit before organizers can confirm finalists.
- **Final round.** Organizers confirm finalists in every active group. With two or more active groups, at least two distinct organizers must confirm overall. Every judge scores every finalist. An organizer then selects and publishes exactly the configured number of winners. The gallery podium displays the published winners, their demo links when present, and any configured prizes.

For hosting, follow [deploy-hackathon](.agents/skills/deploy-hackathon/SKILL.md). For a new Site, approve the owner-only deployment, configure role secrets before deploying, and let Sites provision D1 and apply the migrations on first deployment. Verify the live URL and organizer sign-in before approving the rules, deadline, prizes and participant audience for launch. For a live event, update the existing Site with its current audience, database and rosters unless you explicitly request a change.

When the event ends, decide whether to keep results visible to the existing audience, export records privately or retire the Site. Resume the organizer wizard with that decision and the event checkout or Site URL.

## License

Maksymilian Majer’s original software and documentation contributions are available under the [MIT License](LICENSE). See the [third-party notices](THIRD_PARTY_NOTICES.md) for OpenAI brand rights and upstream materials.
