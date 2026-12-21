---
name: rehearse-hackathon
description: Verify the full submission and judging flow locally with synthetic identities and a disposable database.
---

# Rehearse locally

1. Create a temporary event copy with its own local database and synthetic role environment. Keep real event data and configuration intact. Record expected project counts, balanced assignments, review volume, finalists, and winners.
2. Run `npm run install:ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run db:local`. Use `npm run dev` for the portable organizer and participant UI preview. Use the Worker fixtures below for automated checks.
3. For the actual event configuration, check draft save and resume, draft privacy, submission receipt, deadline enforcement, judge assignments, scorecard submission, approvals, final scoring, organizer export and winner publication. Use a disposable copy with a future deadline for rehearsal, and switch the disposable copy to a past deadline after entering synthetic projects for official-phase checks. Confirm an unauthorized role cannot read protected data or advance judging.
4. Compare expected and actual results. Fix issues and rerun affected checks. After three attempts on the same error, report the blocker. Get an independent review when available. Stop on cancellation and report the last completed check.
5. Smoke-test the actual event copy with a clean local build and preview. Update `HACKATHON-CHECKLIST.md` in the event checkout with automated passes, manual checks and blockers from the rehearsal. Use counts and outcomes. A rehearsal verifies synthetic roles only. Keep previously verified hosted checks unless new evidence changes them. Stop rehearsal processes and keep only the non-sensitive results.

## Built Worker integration fixtures

Run `npm run test:integration` from the kit checkout to build and run the template fixtures automatically with temporary local databases and synthetic identities. The manual fixture commands below let you inspect individual phases or supply a seeded database.

Run each fixture only on a disposable loopback Worker and database. Run `npm run build && npm run db:local` in the fixture checkout, then write the fixture variables to ignored `dist/server/.dev.vars`, beside the generated Wrangler config. Recreate that file after rebuilding. Start `npm start -- --port 49191` in another terminal. Use a different loopback port if it is occupied. These fixtures send synthetic identities directly to this local server. Hosted identity comes from Sites.

### Submissions and two-group rehearsal

Use the template defaults, including two groups, three finalists per group, three winners, a team limit of three and a future deadline. Use a new local database and keep the judge list in this order.

```dotenv
ORGANIZER_EMAILS=organizer@example.test,organizer-two@example.test
JUDGE_EMAILS=organizer@example.test,organizer-two@example.test,judge-a@example.test,judge-b@example.test
```

```sh
SUBMISSIONS_TEST_URL=http://127.0.0.1:49191 \
JUDGING_REHEARSAL_TEST_URL=http://127.0.0.1:49191 \
JUDGING_EXTRA_JUDGES=judge-a@example.test,judge-b@example.test npm test
```

Leave `SUBMISSIONS_TEST_LEGACY` unset for a fresh database. The submissions test seeds synthetic projects, including at least two submitted projects per group for the next fixture. To exercise the gallery and account cap, run `GALLERY_TEST_URL=http://127.0.0.1:49191 npm test` after the submission and rehearsal run. With `galleryOpenBeforeDeadline: true`, the gallery fixture also checks the shareable project fields.

### Two-group official judging

Reuse the seeded disposable database from the previous step. Stop the preview, set a past deadline in the temporary config, rebuild, restore the same `dist/server/.dev.vars`, and restart on the same local database. Start with no official scorecards or winners. Keep the earlier two URL variables unset and run:

```sh
JUDGING_ACTUAL_TEST_URL=http://127.0.0.1:49191 \
JUDGING_EXTRA_JUDGES=judge-a@example.test,judge-b@example.test npm test
```

### Three-group judging

Use a fresh disposable copy. Set `groupCount: 3`, `finalistsPerGroup: 2` and `winnerCount: 2` with a future deadline. CI also runs this fixture with three criteria, a cap of one submitted project per account, and `galleryOpenBeforeDeadline: true`. Build and migrate it as above, put this roster in `dist/server/.dev.vars`, and start on port 49192.

```dotenv
ORGANIZER_EMAILS=organizer@example.test,organizer-two@example.test
JUDGE_EMAILS=judge-a@example.test,judge-b@example.test,judge-c@example.test
```

```sh
JUDGING_MULTI_TEST_URL=http://127.0.0.1:49192 npm test
```

The integration fixtures exercise these fixed event shapes. Run the manual checklist above for a custom event, including its exact pool sizes, finalists, winner count and role assignments.
