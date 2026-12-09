# Tasks

This checklist shows what has been verified, what still needs setup, and which phases are waiting for approval.

## Phase 1 — Foundation

- [x] Give the project its own Git repository. Checked that Git uses this folder as its root. Compared the parent repository's settings, HEAD (what Git has checked out), index presence (whether Git has a staging file), and tracked project paths before and after.
- [x] Write the setup guide and docs for requirements, architecture, the database, API, sources, progress, and decisions.
- [x] Set up React, Vite, Tailwind, TypeScript, Express, and a health route the browser can call at the same address. Chrome showed the connected message in development at 1100 px and in the built app at 390 px.
- [x] Check server settings and keep local credentials out of Git. An invalid setting names the field that needs attention without printing its value.
- [x] Check whether the local MySQL service responds. It answered on port 3306 and reported version 8.0.41.
- [x] Add settings and a model check for remote Ollama. Tests with a local stand-in server cover optional authentication, the API path, timeouts, retries, invalid replies, and a missing model.
- [x] Run lint (code checks), TypeScript checks, automated tests, and the build. Verified that Git can track the environment template and ignores local setting files.
- [x] Organize the Phase 1 files and verify the existing health endpoint. Lint, TypeScript checks, four tests, and the build passed. Chrome showed the connected status and recovered after a simulated failure when **Try again** was clicked.

### Waiting on local settings

- [ ] Check that the app can sign in to MySQL after setting an existing database and dedicated account in `.env`.
- [ ] Check the real Ollama model after setting the remote URL, model name, and any required credentials locally.

## Phase 2.3 — Test a saved RSS feed

- [x] Task 1. Build the RSS client with public HTTPS address checks and download limits. An earlier live check of the official MCP feed passed.
- [x] Task 1 follow-up. Split the secure download from RSS parsing. Run the seven focused tests with `node --import tsx --test tests/rss-client.test.ts`.
- [ ] Task 2. Add repository functions to save feed check results. Awaiting approval.

## Later phases — Awaiting approval

- **Phase 2.** Add SQL migrations to create the tables. Build ways to test, manage, and retrieve sources.
- **Phase 3.** Group duplicate stories, build summaries from evidence, and let generation pick up from saved progress.
- **Phase 4.** Save complete daily updates together, build Today and Archive, and check both screens in a browser.
- **Phase 5.** Test the whole process and compare sample issues with their sources.
