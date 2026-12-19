---
name: setup-hackathon
description: Set up or resume a hackathon event copy, confirm event and judging settings, and launch a local preview.
---

# Set up a hackathon

1. Inspect the current directory, Git state and `hackathon.config.ts`. If an event copy already exists, preserve its edits and resume from the first unfinished step. For a new event, copy only template source into a new empty directory and initialize a fresh `main`. Leave template history, remotes, private data and runtime files behind.
2. Interview the organizer in their language. Ask for the event name, deadline with local time and time zone, expected **project** count, judge and organizer counts, judging criteria, rules, finalist count and winners. Offer practical defaults once you know their goals. Ask for counts or availability in chat. Put actual role emails in the runtime settings with the organizer's approval.
3. Propose the plan and freeze acceptance checks with the organizer. Show groups, approximate projects per group and reviews per judge, maximum first-round finalists and final-round reviews per judge. Assign at least one judge per group, budget for enough finalists to pick all winners, and require at least two distinct organizers for multiple active groups. Resolve invalid staffing or final size before configuring. Confirm the local deadline and UTC offset.
4. Edit `hackathon.config.ts` with approved public event information. Order the comma-separated judge roster for round-robin distribution and keep it in runtime settings. Use only synthetic accounts in an ignored local `.dev.vars` before building. Freeze group count and roster before scoring begins.
5. Run `npm run install:ci` if needed, `npm run lint`, `npm test`, `npm run build` and `npm run db:local`. Start `npm run dev` for the portable loopback preview. Confirm the configured event and deadline in the UI when browser access is available. If Linux file watching hits `EMFILE` or the default port is busy, retry with `CHOKIDAR_USEPOLLING=1 npm run dev -- --hostname 127.0.0.1 --port 5174` or another free loopback port.
6. For a fresh event, stage the reviewed source including the final `hackathon.config.ts`. Check the staged files for credentials, private rosters, rehearsal data and local runtime state. Unless the organizer requests no commits, make the first local commit on `main` and verify that it includes the event config and has no upstream. If Git has no author identity, use an approved identity for that commit only or report the missing identity and leave the reviewed changes staged.
7. Show the configuration, local URL and any failed or skipped checks. Run the rehearsal skill, then present the owner-only deployment plan. After explicit approval, continue with deploy-hackathon in the same event copy.
