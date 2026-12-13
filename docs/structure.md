# How the website is built

```mermaid
flowchart LR
    B[Browser] -->|pages| N[Next.js]
    B -->|/api, /ws| N -->|forwards| D[Django backend]
    N -->|server rendering,<br>with your cookie| D
```

The website holds **no business rules**. Who may see what, what is valid and what it costs are decided
by the backend; the site shows the answer.

## Folders

| Folder | Holds |
| --- | --- |
| `src/app` | routes only; a piece used by one route sits beside its page |
| `src/components/ui` | shared building blocks that know no feature |
| `src/components/layout` | header, footer, navigation badges |
| `src/components/<feature>` | `auth`, `chat`, `listing`, `valuation`, `search`, `map`, `messaging`, `support`, `reference`, `ai` |
| `src/lib/<feature>` | logic without markup: `http`, `forms`, `auth`, `account`, `listing`, `search`, `map`, `messaging`, `support`, `reference`, `ai` |
| `src/api` | the generated API contract; never edited by hand |

Imports go one way, and ESLint enforces it:

```mermaid
flowchart LR
    app --> features[components/feature] --> ui[components/ui]
    features --> lib
    app --> lib
```

A new file goes in its feature's folder, never loose in `components` or `lib`. Styling is Tailwind in
the component; `globals.css` holds only what is shared.

## Routes

| Group | Who | Pages |
| --- | --- | --- |
| `(public)` | anyone | home, `/listings` and a listing, agency pages, sign-in, registration, emailed-link pages, `/about-estimates` |
| `(app)` | signed in | dashboard, my listings (create, edit, assistant, review, preview), messages, profile, password, favourites, notifications, verification, support, closure |
| `admin` | administrators | `admin/sign-in`, then everything under the guarded `(protected)` group |

A page is usually a small server `page.tsx` (guard and settings) plus a `…-client.tsx` that does the
work in the browser.

## Where the main features live

| Feature | Start reading at |
| --- | --- |
| Editing a listing | `src/app/(app)/account/listings/[id]/draft-editor.tsx` |
| Assistant chat | `src/app/(app)/account/listings/[id]/assistant/assistant-client.tsx` |
| Review and publish | `src/app/(app)/account/listings/[id]/review/review-client.tsx` |
| Browse, search, map | `src/app/(public)/listings/page.tsx`, `src/components/search`, `src/components/map` |
| Price estimate and forecast | `src/components/valuation` |
| Messaging | `src/components/messaging`, `src/lib/messaging` |

## Things to keep

- Every figure that is an estimate goes through `src/components/valuation/estimate-figure.tsx`, which
  carries its explanation. `/about-estimates` follows the backend's price model page: change them
  together.
- Every AI feature starts through `useAiNotice` (`src/components/ai/ai-notice.tsx`), the one-time
  notice that text goes to an outside service. AI replies are shown as plain text.
- No user-facing text says "demo".
- Maps show an approximate area, never a property's exact position.
