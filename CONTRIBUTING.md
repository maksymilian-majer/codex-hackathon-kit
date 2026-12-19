# Contributing

Run the following checks after changes. Use `npm run install:ci` when dependencies are missing or the lockfile changes.

```sh
npm run lint
npm test
npm run build
npm run db:local
```

Test changes to participant, judge or organizer workflows using the rehearsal skill and synthetic accounts. Keep applied migrations intact and append migration files for schema changes. Keep participant data, role rosters, credentials and runtime state outside commits. Preserve the existing [third-party notices](THIRD_PARTY_NOTICES.md).

Verify permission and attribution for third-party material before adding it. Confirm distribution clearance for the remaining Sites Vinext starter material before publicly redistributing it.

For a public release, use distinct branding and describe compatibility with Codex and ChatGPT Sites in plain text. Check the [OpenAI Brand Guidelines](https://openai.com/brand/) before adding OpenAI brand assets or releasing the project, plugin, or marketplace under their current names.
