<p align="center">
  <img src="docs/images/logo.svg" width="80" height="80" alt="EstateAI icon">
</p>

<h1 align="center">EstateAI Website</h1>

<p align="center">
  <a href="#documentation">Documentation</a> &bull;
  <a href="https://github.com/riyanj220/estate-ai-frontend/issues/new?labels=bug">Report Bug</a> &bull;
  <a href="https://github.com/riyanj220/estate-ai-frontend/issues/new?labels=enhancement">Request Feature</a>
</p>

<p align="center">
  <strong>Property in Karachi, with AI to list it, find it and price it.</strong>
</p>

<p align="center">
  <a href="#run-it"><img src="https://img.shields.io/badge/RUN_IT-00a2ed?style=for-the-badge" alt="Run it"></a>
  &nbsp;
  <a href="#documentation"><img src="https://img.shields.io/badge/DOCUMENTATION-f77f00?style=for-the-badge" alt="Documentation"></a>
  &nbsp;
  <a href="https://github.com/riyanj220/estate-ai-backend"><img src="https://img.shields.io/badge/BACKEND_REPO-00a2ed?style=for-the-badge" alt="Backend repository"></a>
  &nbsp;
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/POWERED_BY-NEXT.JS-black?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Powered by Next.js"></a>
</p>

---

The website of EstateAI. Next.js 16 (App Router), strict TypeScript and Tailwind. The backend, and
the documentation of the product as a whole, is
[`estate-ai-backend`](https://github.com/riyanj220/estate-ai-backend).

<p align="center">
  <img src="https://raw.githubusercontent.com/riyanj220/estate-ai-backend/main/docs/images/home.jpg" alt="The EstateAI home page">
</p>

## Screenshots

Click a title to open it.

<details>
<summary><strong>AI listing assistant: a chat fills in the form</strong></summary>
<br>
<img src="https://raw.githubusercontent.com/riyanj220/estate-ai-backend/main/docs/images/assistant.png" alt="The assistant saving a property's details from a message in Roman Urdu">
</details>

<details>
<summary><strong>Search in your own words</strong></summary>
<br>
<img src="https://raw.githubusercontent.com/riyanj220/estate-ai-backend/main/docs/images/search.png" alt="A sentence turned into filters, and the listing it found">
</details>

<details>
<summary><strong>Price estimate and five-year forecast</strong></summary>
<br>
<img src="https://raw.githubusercontent.com/riyanj220/estate-ai-backend/main/docs/images/estimate.png" alt="The estimated value, what moves it, and the price forecast">
</details>

<details>
<summary><strong>Messaging between buyer and seller</strong></summary>
<br>
<img src="https://raw.githubusercontent.com/riyanj220/estate-ai-backend/main/docs/images/messaging.png" alt="A conversation about a house">
</details>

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
