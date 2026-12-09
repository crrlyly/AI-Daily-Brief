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

1. **Extract articles from sample RSS.** Done. Replaced manual tag handling with `rss-parser`. The parser tests verify article fields, skipped entries, malformed XML, and rejected document type declarations.
2. **Fetch one predefined feed.** Done. Node's built-in fetch downloads only the backend-defined MCP feed, rejects redirects, and enforces a 10-second timeout and a 1 MiB body limit. Removed the old downloader and its specialized tests. The live MCP feed returned 30 article objects, all 24 default tests passed, and lint, type checking, and the build passed.
3. **Save articles in MySQL.** Add one articles table and a small repository function. Have MySQL enforce one row per normalized article URL, which means the same URL with consistent formatting. Import the same sample twice in the separate test database and check that the second run adds no rows.
4. **Run a manual import.** Fetch, parse, and save from one command. Report how many articles were saved or skipped and show a clear message if the import fails. This is the first end-to-end checkpoint.
5. **Add more trusted feeds and summarize a small batch.** Add predefined feeds one at a time. Send saved titles and excerpts to remote Ollama through Express using `POST /api/chat`. Validate the summary and keep source links.

**Next approval:** Step 3, saving articles in MySQL.

## Deferred until needed

- Saved-source testing and check-result storage, the source-management screen, arbitrary feed URLs, and more advanced network protections for those URLs. The existing add and edit source routes remain available.
- Atom, GitHub retrieval, article-page extraction, and grouping coverage of the same story across different article URLs.
- Scheduled jobs, retries that resume work, summary caching, daily issue revisions, and the Today and Archive screens.
- Broader edge-case coverage, performance tuning, and production infrastructure.
