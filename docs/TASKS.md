# Tasks

This checklist shows what has been verified, what still needs setup, and which phases are waiting for approval.

## Phase 1 — Foundation

- [x] Give the project its own Git repository. Checked that Git uses this folder as its root. Compared the parent repository's settings, HEAD (what Git has checked out), index presence (whether Git has a staging file), and tracked project paths before and after.
- [x] Write the setup guide and docs for requirements, architecture, the database, API, sources, progress, and decisions.
- [x] Set up React, Vite, Tailwind, TypeScript, Express, and a health route the browser can call at the same address. Chrome showed the connected message in development at 1100 px and in the built app at 390 px.
- [x] Check server settings and keep local credentials out of Git. An invalid setting names the field that needs attention without printing its value.
- [x] Verify the local MySQL connection. The read-only check used the local `.env` settings, signed in on port 3306, selected the app database, and reported version 8.0.41.
- [x] Add settings and a model check for remote Ollama. Tests with a local stand-in server cover optional authentication, the API path, timeouts, retries, invalid replies, and a missing model.
- [x] Run lint (code checks), TypeScript checks, automated tests, and the build. Verified that Git can track the environment template and ignores local setting files.
- [x] Organize the Phase 1 files and verify the existing health endpoint. Lint, TypeScript checks, four tests, and the build passed. Chrome showed the connected status and recovered after a simulated failure when **Try again** was clicked.

- [x] Check the real Ollama model using the settings in the ignored `.env` file. The remote API answered and listed the configured model.

## Phase 2.1 — Sources table

- [x] Create the first migration and test it in a separate MySQL 8.0.41 database. Checked that new sources start disabled, status fields start empty, and MySQL rejects duplicate keys and invalid flag values. Confirmed that marking a source removed keeps its row. Rolled back the sample test data.
- [x] Apply the verified migration to the app database and confirm the new table is empty.

## Phase 2.2 — Add and edit sources

- [x] Add and simplify the two local Express routes for creating and editing sources. Verified that the built app starts without MySQL, health returns 200, and a valid source write returns 503. See the [source API](API.md#add-or-edit-a-source) for request behavior.
- [x] Group tests by endpoint and trim seven extra cases while keeping the GitHub missing-owner check, critical security checks, and separate database safeguards.
- [x] Verify Phase 2.2. The default suite passed 16 tests, and the full suite passed 24 with the separate MySQL test database. The tests cleaned up their sample rows. Lint, type checking, and the build passed. See the [testing guide](TESTING.md) for the individual checks.

## Phase 2.3 — Test a saved RSS feed

- [x] Task 1. Build the RSS client with public HTTPS address checks and download limits. All seven client tests and the live check of the official MCP feed passed. Lint, type checking, the build, and all 23 default tests passed.
- [x] Task 1 follow-up. Split the secure download from RSS parsing. All seven client tests and all 23 default tests passed again, along with lint, type checking, and the build.
- [ ] Task 2. Add repository functions to save feed check results. Awaiting approval.
- [ ] Task 3. Coordinate the check in the source service.
- [ ] Task 4. Add the route and controller.
- [ ] Task 5. Verify the full flow and update its documentation.

## Later phases — Awaiting approval

- **Remaining Phase 2 steps.** Add source management screens and more ways to retrieve sources.
- **Phase 3.** Group duplicate stories, build summaries from evidence, and let generation pick up from saved progress.
- **Phase 4.** Save complete daily updates together, build Today and Archive, and check both screens in a browser.
- **Phase 5.** Test the whole process and compare sample issues with their sources.
