---
name: organize-hackathon
description: Guide an organizer through creating, rehearsing, launching, judging, publishing results and closing a hackathon using the Codex Hackathon Kit.
---

# Organize a hackathon

Work in the organizer's language. Ask which event and what they want to do now. Show the next decision and what is currently known. Update one stage at a time and record verified progress in the event checklist.

## Locate the event

- If the organizer already has an event checkout, inspect its `hackathon.config.ts`, Git revision and `.openai/hosting.json`. Read `AGENTS.md` and the relevant kit skill in that checkout. If a Site ID exists, check the exact Site's status, access and latest version first. If only a Site URL or ID is supplied, use the Sites skill to identify its source. Ask for the correct event copy if it remains ambiguous.
- For a new event from an empty workspace, use the [Codex Hackathon Kit](https://github.com/maksymilian-majer/codex-hackathon-kit), or a local kit checkout the organizer supplies. While the repository is private, use authenticated GitHub SSH (`git@github.com:maksymilian-majer/codex-hackathon-kit.git`). After public release, use `https://github.com/maksymilian-majer/codex-hackathon-kit.git`. Copy its tracked files, including the Codex marketplace and plugin manifests, into a separate empty event directory. Initialize a fresh `main` there and verify that the event has no Git remotes or upstream. Preserve the kit. If access is blocked, ask for a readable checkout. Use the event copy's `.agents/skills/setup-hackathon/SKILL.md`.
- Read `HACKATHON-CHECKLIST.md` before proposing the next step. For an older event without this file, copy the blank checklist from a readable kit checkout, or initialize a short table with the setup, staffing, rehearsal, deployment, roles, launch, judging, results and closeout checks below. Keep existing rows and notes. Mark missing evidence **Pending**, **Manual** if someone must verify it, or **Blocked** if a prerequisite is missing.
- Reconcile the checklist with `hackathon.config.ts`, the hosting manifest and native Sites responses, the current judging phase, and any verified rehearsal. A previous checkbox or a saved role secret is insufficient evidence for current readiness. Update only affected rows when evidence changes. Record the verified stage and next action after each milestone, keeping emails, scores, secret values, live identifiers and URLs out of the checklist. Return the actual Site link in the organizer handoff when appropriate. If registration, deployment or publication is uncertain, check existing state before another write.

## Setup and rehearsal

Use `setup-hackathon` to agree on rules, submission deadline and time zone, team size, submission cap per account, gallery opening time, staffing, expected project count, group sizes, judging criteria, finalists and winners. Ask what every winner receives and what differs by rank. Use `winnerPrizes.common` for benefits shared by winners and `winnerPrizes.perPlace` for rank-specific amount and detail. Publish prize wording and public contact addresses only with organizer approval. Run the [role and launch checklist](references/roles-and-readiness.md) to plan organizer coverage, the actual ordered judge groups, and staffing load. Record counts and any manual verification in the project checklist.

Run `rehearse-hackathon` in a disposable copy with synthetic identities and a separate local database. Use the event copy for a clean preview. Report results against the agreed setup and surface any hosting prerequisites or skipped checks.

## Set up the Site and launch

Follow `deploy-hackathon` after the organizer approves the destination and release. A new Site starts owner-only. If it already exists, work with that Site. Explain two distinct controls: Sites access lets someone open the portal, and the app's `ORGANIZER_EMAILS` or `JUDGE_EMAILS` assigns event roles. Site ownership alone does not grant the app's organizer role. Confirm intended organizers and judges have both access and the matching role. Verify at least one designated organizer can use organizer navigation before launch.

Before the first participant launch, reconcile the project checklist with the [role and launch checks](references/roles-and-readiness.md). Verify the intended accounts can both access the Site and use their roles. Show any pending, manual or blocked launch checks before opening the event. Source changes to `hackathon.config.ts`, presentation and prizes require rebuilding and deploying the existing Site. Hosted roles live in runtime settings. Role-secret changes take effect after redeploying the existing saved version on the same Site, with approval. Keep the current audience and verify role readiness after deployment.

For a Site already accepting submissions, inspect the current deployment and event phase. Show the proposed changes and impact on deadlines, entries, scorecards and access. Keep the existing Site ID, database, rosters and audience unless a specific change is approved. Never reset official state to satisfy an initial-launch check. Use `deploy-hackathon` for approved source or runtime-secret changes and recheck the expected event state afterwards. If scoring has started, verify the impact on assignments and completed scorecards before accepting a roster or structure change.

Show the verified URL and proposed launch audience. Apply sharing changes or invitations only on explicit request. Wait for the organizer to confirm before presenting the Site as launched to participants. If email or event announcements are needed, prepare a draft unless sending is expressly authorized.

## Judging, results and close

- After the cutoff, check available app state with the organizer: submissions received, eligible judges, incomplete scorecards and groups ready for finalist confirmation. Preserve the approved group arrangement and the separation between rehearsal and official judging. Have judges submit their own ratings and organizers confirm finalists using the app. Do not fabricate scores or choose winners on their behalf.
- Review final-round completion with the organizer. Ask them to verify the ranked winners and prize text. Have an authorized organizer publish through `/results`. Confirm the participant results in `/gallery` and the links visible on the podium. Explain that results publication changes what the current audience can see. Keep any unrelated audience settings intact.
- For closing, confirm whether to leave results available, export records privately, or retire the Site. Record the results and exports the organizer requests. Use supported native controls for retirement after explicit consent. Treat audience changes, unpublishing, announcements and data deletion as separate actions. Report any requested action that current tools cannot perform. Confirm the verified final Site state and record the saved closeout decision and next action.
