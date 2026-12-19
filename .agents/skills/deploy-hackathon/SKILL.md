---
name: deploy-hackathon
description: Prepare and deploy a rehearsed hackathon to a fresh Sites destination after explicit approval.
---

# Deploy the event

1. Confirm the approved config, rehearsal outcome, clean source and protected audience. Check the source and build inputs for participant data, local databases, role rosters, credentials and any previous Site's identity. Run `npm run lint`, `npm test`, `npm run build` and `npm run db:local` for local verification if inputs changed since rehearsal.
2. Show the organizer the destination and access plan, required bindings, role variables, migrations and rollback plan. Get explicit approval before creating a Site, pushing a source branch, deploying or changing access. Keep the official site private unless the organizer approves another audience.
3. Use the installed `sites:sites` skill for the new server-backed Site when available. If this environment has no Sites deployment tools, report that gap and hand off the verified source to an organizer with access. Persist only the returned `project_id` in this event copy's `.openai/hosting.json`. Keep D1 binding `DB` with a fresh database. Use hosted ChatGPT sign-in and configure `ORGANIZER_EMAILS` and `JUDGE_EMAILS` in Sites runtime settings. Run the Sites source and packaging helpers from the event copy and let Sites apply migrations before deploying the Worker.
4. Verify the deployed URL, access rules, sign-in, empty official submissions, and organizer navigation. Use participant preview or a separate rehearsal Site for synthetic activity. Resolve uncertain deployment state before retrying.
5. Hand off the Site URL, source revision, access and role configuration locations, and deployment version. For later deployments, record the previous working version and review its compatibility with applied D1 migrations before rolling back. For an unsuccessful first deployment, keep sharing private and resolve the build or migration issue before launch.
