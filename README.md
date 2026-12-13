# EstateAI frontend

The website of EstateAI, a property marketplace for Karachi with AI-assisted listing and search.
Next.js 16 (App Router), strict TypeScript and Tailwind. The backend, and the documentation of the
product as a whole, is [`estate-ai-backend`](https://github.com/riyanj220/estate-ai-backend).

## Run it

Needs Node 24 (`.nvmrc`) and a running backend.

```bash
nvm use
npm ci
npm run dev
```

Open <http://localhost:3000>. To run everything with Docker instead, see `docs/guides/docker.md` in the
backend repository.

## Documentation

| Read | For |
| --- | --- |
| [How the website is built](docs/structure.md) | folders, routes, where a piece of code goes |
| [Talking to the backend](docs/backend.md) | the API client, sign-in, saving, live updates |
| [Testing](docs/testing.md) | the Playwright suite and its stub backend |

## Settings

| Variable | Purpose |
| --- | --- |
| `BACKEND_URL` | where `/api` and `/ws` are forwarded (default `http://127.0.0.1:8000`); fixed at build time |
| `AI_FEATURES` | `1` shows the AI features: search by description and voice, "Create with AI", the assistant |
| `SAMPLE_SIGN_IN` | `1` fills the sign-in form with a sample account; never where real accounts matter |
| `BACKEND_OPENAPI_PATH` | where `api:sync` reads the contract (default `../estate-ai-backend/openapi.yaml`) |
| `BACKEND_OPENAPI_URL` | the backend `main` copy the online `api:check` compares with |
| `PW_CHANNEL` | run Playwright in an installed browser, for example `chrome` |

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` / `typecheck` | ESLint, `tsc --noEmit` |
| `npm run api:sync` / `api:check` | update or verify the generated API client |
| `npm run test:e2e` | Playwright ([details](docs/testing.md)) |
| `npm run check:prod-admin` / `-listings` / `-profile` | checks against a production build |
