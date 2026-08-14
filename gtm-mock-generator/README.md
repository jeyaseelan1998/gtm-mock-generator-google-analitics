# GTM Checkout Mock Generator

A tiny local web app to configure and generate the IMC checkout mock-data
snippet you paste into the **staging page's DevTools console**. It replaces
hand-editing `purchase-mock-script.js` and manually juggling `START_INDEX`.

Why a generator and not a runner: the events must be pushed into the
`window.dataLayer` of a page where the GTM container is loaded (the real
staging checkout page). A Node process can't inject into that remote page, so
this tool makes the *paste* effortless instead — while keeping events firing
from the actual checkout page (correct `page_location`).

## Run

```bash
cd gtm-mock-generator
npm start          # or: node server.js
```

Open http://localhost:4321

No dependencies, no `npm install` needed (plain Node HTTP server).

## Use

1. Fill in the config (failure URL, users per run, per-user ranges, delays).
2. Leave **Auto-continue** on so re-runs never repeat user indices.
3. Click **Copy console snippet** (or **Copy bookmarklet**).
4. On the staging page: open DevTools → Console, paste, Enter.
   - Or save the bookmarklet as a bookmark and click it while on the page.
5. The snippet prints the user-index range it ran and a `test_run` batch tag —
   use that tag (or the run's date range) to exclude this data in GA4 later.

## Duplicate avoidance

Progress is stored in the **staging page's** `localStorage`
(`imc_mock_checkout_progress`). Each run saves the last completed user index and
the next run auto-continues after it, so pasting again in a new session never
re-runs the same users. To override: turn off Auto-continue and set an explicit
start index, or tick **Reset saved progress** to start clean.

## Files

- `server.js` — zero-dependency static file server.
- `public/index.html` / `styles.css` / `app.js` — the config UI.
- `public/engine.template.js` — the real simulation code with a `CONFIG`
  placeholder the UI fills in. This is the single source of truth for the
  event logic (ported from `purchase-mock-script.js`).
- `public/test-users.html` / `test-users.js` — a second, simpler flow for
  testing one fixed user id at a time (see below).
- `public/script.js` — the engine for that flow, with a `CONFIG` placeholder.

## Test-users flow (fixed test ids)

For verifying that `hashed_user_id` reaches GA4 as a custom dimension, open
`test-users.html` instead. Pick one of the four fixed test ids (`b140 a140`,
`b141 a141`, `b142 a142`, `b143 a143`), copy the snippet, and paste it into
the staging console. It walks that single user through a complete purchase —
funnel steps through `view_payment_success` — for **every purchasable product
in `query.md`, one at a time**. Every push carries `hashed_user_id` as a
plain top-level key on the event object (not via `gtag('set', ...)`), so a
GTM Data Layer Variable can read it straight off the event and feed it into
the GA4 tag's custom dimension.
