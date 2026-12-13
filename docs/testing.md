# Testing

The tests are Playwright, in `tests/e2e`, one file per area, with accessibility (axe) checks in them.
They run the real website against a **stub backend** (`tests/e2e/stub-backend.mjs`), so no Django or
database is needed. The stub has switches (URLs such as `/__assistant-mode`) to force slow, failed or
unusual answers.

The full suite is large (30 to 50 minutes on 4 cores). While working, run only what you touched:

```bash
npx playwright test tests/e2e/listing-images.spec.ts
```

| Command | Runs |
| --- | --- |
| `npx playwright test [file]` | serially against `next dev` |
| `npm run test:e2e:smoke` | the `@smoke` tests |
| `npm run test:e2e:changed` | smoke plus changed spec files |
| `npm run test:e2e:related` | smoke plus specs your changes can affect (`tests/e2e/related.json`) |
| `npm run test:e2e` | everything, in parallel shards |

Once: `npx playwright install chromium`, or use `PW_CHANNEL=chrome`. `E2E_SHARDS` sets the number of
shards, `E2E_ONLY` picks one, `E2E_SERVER=dev` uses `next dev`.

**Shards.** The stub keeps state, so each shard has its own stub (port `4010+i`), app (`3100+i`) and
build folder. Take ports from `tests/e2e/ports.ts`. A test that fails only in parallel depends on
another test.

**Production checks.** `npm run check:prod-admin`, `check:prod-listings` and `check:prod-profile` build
the site and check what `next dev` cannot show: redirects, caching headers and upload limits.

CI runs lint, types, build, the production checks, the API check and the related tests; the full suite
runs nightly and on request.
