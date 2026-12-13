# Talking to the backend

## One client, generated from the contract

```mermaid
flowchart LR
    Y["backend openapi.yaml"] -->|npm run api:sync| S[src/api/schema.ts] --> C["lib/http/api.ts<br>getApi()"]
```

`getApi()` is the only place the client is built. In the browser it calls its own origin, which
`next.config.ts` forwards to Django. On the server it calls Django directly, passes your cookie on
and gives up after 5 seconds. Wrong paths or fields fail the type check.

**After a backend API change:** run `npm run api:sync` and commit `src/api/`. CI fails on a stale
client, and on `main` also if it differs from the backend's `main`.

The proxy allows 45 seconds (an assistant reply can take about 30) and large uploads through, so the
backend's own refusal reaches the browser.

## Signing in

The session is an `HttpOnly` cookie that scripts cannot read.

| Where | What |
| --- | --- |
| `lib/auth/session.tsx` | in the browser: who is signed in (asks `/api/v1/me` on load, focus and navigation), sign-in, sign-out |
| `lib/auth/current-account.ts` | on the server: `requireAccount` and `requireAdmin` redirect to sign-in |
| `src/proxy.ts` | records the requested path, so you return to it after signing in |

These guards are for the user's convenience; the backend refuses anyway.

## Changing things

- **CSRF** (`lib/http/csrf.ts`): every change is wrapped in `withCsrf`, which fetches a token, keeps it
  in memory and retries once if it went stale.
- **Idempotency**: publishing and messaging send a key, so a double click or retry does not repeat.
- **Errors**: the backend's code becomes a sentence written here; server text is not shown blindly.
  `429` shows the wait.

## Forms built from the registry

The listing form is not hard-coded. `useRegistry` fetches the field definitions, and the editor draws
the controls that apply to this type of property, with their limits and choices. One display rule is
not in that data: decimals show their full scale ("35.00") except the area fields, which are trimmed
("2,400.5").

## Saving without overwriting

Save is explicit and sends only changed fields plus `base_revision`. If the listing changed elsewhere,
the answer is a conflict: what you typed stays, and each differing field offers "Keep mine" or "Use
latest".

## Live updates

`lib/messaging/live.ts` opens one WebSocket per page. It only listens; events carry ids, so new content
is read through the API. It reconnects after 1, 2, 4 … up to 30 seconds, and not at all when the
session has ended.
