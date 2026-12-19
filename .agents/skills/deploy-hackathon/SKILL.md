---
name: deploy-hackathon
description: Prepare and deploy a rehearsed hackathon to a fresh Sites destination after explicit approval.
---

# Deploy the event

1. Confirm the event config and rehearsal outcome. Inspect the event copy's source and build inputs. Exclude rehearsal data, injected fixtures, local databases, local environment and runtime files, and credentials. Build fresh from the event copy with its approved settings. Run `npm run lint`, `npm test`, `npm run build` and `npm run db:local` for local verification if inputs changed since rehearsal.
2. Show the organizer the destination, owner-only access, required bindings, role variables, migrations and rollback plan. Ask for explicit approval covering Site registration, the push to its Sites source repository, and deployment. Once approved, continue through deployment in the same run if native tools and authorization are available. Keep the Site owner-only. Invitations and audience changes require a separate request.
3. Use the installed `sites:sites` skill and check that native registration, source access, environment settings, and deployment are available. If a capability or authorization is missing, pause and provide the event path, completed checks, pending step, and any known Site ID or deployment ID. Resume the same event copy and existing Site in Sites-enabled Codex. Resolve any uncertain registration or deployment before retrying.
4. Register a server-backed Site only if none exists for this event. Persist its `project_id` in this event copy's `.openai/hosting.json` and keep D1 binding `DB`. Sites provisions a fresh database on first deployment and handles hosted ChatGPT sign-in. Set the approved `ORGANIZER_EMAILS` and `JUDGE_EMAILS` as runtime secrets before deploying. Run the Sites source and packaging helpers from the event copy. Check the resulting archive for the same exclusions before deployment. Sites applies migrations before releasing the Worker.
5. Confirm the deployment succeeded and return its literal URL, source revision and deployment version. Confirm owner-only access. Verify empty official submissions, hosted sign-in and organizer navigation when the available tools permit, and report any unchecked items. Use participant preview for synthetic activity. For later deployments, check the previous version's compatibility with applied D1 migrations before rolling back.
