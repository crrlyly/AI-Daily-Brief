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

## Phase 2.3 — Completed RSS groundwork

- [x] Task 1. Build the RSS client with public HTTPS address checks and download limits. All seven client tests and the live check of the official MCP feed passed. Lint, type checking, the build, and all 23 default tests passed.
- [x] Task 1 follow-up. Split the secure download from RSS parsing. All seven client tests and all 23 default tests passed again, along with lint, type checking, and the build.

## MVP roadmap

Review and approve each task before implementation. Start with one feed and one manual command.

1. **Extract articles from sample RSS.** Done. Use `rss-parser` to turn XML text into articles. Tests cover article fields, skipped items, and malformed XML.
2. **Fetch one predefined feed.** Done. Start with the backend-defined MCP feed. Use built-in fetch with a 10-second timeout, check the HTTP status, and check the text length before parsing. The live MCP feed returned 30 articles, and all 24 default tests passed.
3. **Save articles in MySQL.** Done. Applied migration 002 to the separate MySQL test database. Saving one sample article twice left one row with the expected fields. All 33 tests passed with MySQL configured, and lint, type checking, and the build passed.
4. **Run a manual import.** Done. `npm.cmd run import:articles` fetches, parses, and saves the MCP feed. Two verified runs in the separate test database each skipped 30 existing articles and added no rows. All 33 tests passed with MySQL enabled, as did lint, type checking, and the build.
5. **Add more trusted feeds and preview a Today summary.**
   - **Add Google DeepMind.** Done. The first run saved 100 articles in the separate test database. The second skipped all 100 and added no rows. Verified MCP remains the default. All 33 tests passed with MySQL enabled, along with lint, type checking, and the build.
   - **Preview a Today summary.** Express sends titles and excerpts for the configured calendar day to Ollama using `POST /api/chat` and returns the summary with original links. All 35 tests passed with the separate MySQL test database, including both local midnight boundaries and an empty day.
   - **Check remote Ollama.** A live example timed out with the configured limit and succeeded on retry with a temporary 60-second limit. Lint, type checking, and the build passed.
   - **Ground Today summaries in article text.** Use the saved feed body first, then try reviewed Google publisher pages. Ollama selects source sentences so the app can keep each number in its original wording. Label unavailable pages as headline only and skip items without a concrete developer update. Live retrieval read the transcription and AlphaFold Kinome posts. Migration 003 and all 37 tests passed in the separate test database. Lint, type checking, and the build passed.
   - **Live preview check.** With a temporary 120-second limit, the model included the transcription release and skipped AlphaFold Kinome. The selected sentences came from the source, but the model missed the Gemini API availability detail.

   - **Optional preview date.** A JSON `date` selects a saved calendar day in the newsletter time zone. Omitting it keeps today as the default.
   - **Neutral summaries.** Verified both saved December 10 articles with remote Ollama. The preview distinguished streaming from batch transcription and reported the six-species scope of AlphaFold Kinome. All 39 tests, lint, type checking, and the build passed.

**Summary Phase 2 implemented:** Reject previews containing twelve consecutive words copied from an article. Compare case and punctuation consistently. This Week awaits approval.

**Browser preview Step 1 complete:** Built the date form and two sample article cards, with date changes updating the heading locally. Verified desktop and mobile layouts, date changes, an empty date, original link destinations, and zero API requests. Lint, type checking, and the build passed. Step 2 below replaces the samples.

**Browser preview Step 2 complete:** Replaced sample data with the existing Express preview endpoint through a frontend service. Added loading, empty-day, and error messages. Verified real December 10 summaries from the app database and remote Ollama, a real empty day, simulated failure and recovery, original links, and mobile layout. Preserved the browser Host header in Vite's proxy so local-request checks work. All 41 tests passed against the separate MySQL database, as did lint, type checking, and the build. Stop after this step for review.

The preview controller uses one catch block for unexpected failures, logs the error in the server terminal, and checks Ollama configuration before querying MySQL. The optional test date remains supported.

## Deferred until after the MVP

- Replaced `env.ts` validation with direct environment reads and defaults, following the approved MVP example. Ollama is unconfigured until an address and model are both present. Invalid values can fail later when used. Startup validation is deferred in the hardening checklist.

- Simplified database setup to one exported `db` pool. Repositories import it directly. Source editing keeps its existing transaction locally. The import command and tests close their connections when finished. All 41 tests passed with the separate MySQL database, as did lint, type checking, and the build. Verified that selecting the app database for tests is rejected. Pool tuning, a shared transaction helper, and server shutdown handling are tracked in [hardening-checklist.md](../hardening-checklist.md).

- Saved-source testing and check-result storage, the source-management screen, arbitrary feed URLs, and more advanced network protections for those URLs. The existing add and edit source routes remain available.
- RSS download hardening, including a streaming size limit, redirect restrictions, and stricter XML checks.
- Atom, GitHub retrieval, article-page extraction beyond the two reviewed Google sites, and grouping coverage of the same story across different article URLs.
- Scheduled jobs, retries that resume work, summary caching, daily issue revisions, and the Today and Archive screens.
- Broader edge-case coverage, performance tuning, and production infrastructure.

- Added a mount effect to load today automatically. Verified the initial empty-date request and empty-day message in the browser. Lint, type checking, and the build passed.

- The preview date field now starts with today in the browser�s local time zone. Type checking passed.
