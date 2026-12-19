# Contributing

Run the following checks after changes. Use `npm run install:ci` when dependencies are missing or the lockfile changes.

```sh
npm run lint
npm test
npm run build
npm run db:local
```

Test changes to participant, judge or organizer workflows using the rehearsal skill and synthetic accounts. Keep applied migrations intact and append migration files for schema changes. Keep participant data, role rosters, credentials and runtime state outside commits. Preserve the existing [third-party notices](THIRD_PARTY_NOTICES.md).

Distribution clearance for the full starter and project has not been recorded. Confirm it before public redistribution or adding a project-wide license.
