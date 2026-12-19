# Testing

This guide lists what the automated tests check and what each one expects. The API tests start their own temporary Express server. The **Needs** column shows when a test also needs a separate MySQL database. The suite uses a local stand-in for Ollama and makes no calls to remote services.

Database tests load `tests/helpers/test-environment.ts` before the shared pool. It rejects a test database name matching the app database and selects the test database for that test process. Setup also checks `SELECT DATABASE()` before writing fixtures. Database-unavailable tests simulate failed pool calls, and cleanup closes the pool with `db.end()`.

## Run the tests

### Daily card details: browser display

Used the built frontend and real Express with a temporary five-story saved issue in the verified separate database. Confirmed three saved points and the benefit sentence display exactly; a one-point story shows only one bullet; null relevance, older records, and headline-only entries hide unavailable sections. The key-point/relevance Lorem ipsum blocks are gone. Original links remain correct, and pagination shows four cards then one with its own saved details. At 320, 768, and 1440 pixels there was no horizontal overflow. Opening and reading the saved issue made no generation POSTs. The fixture was removed and temporary server stopped. All 75 existing tests passed, plus lint, type checking, and build. No automated tests were added or changed.

### Daily card details: generation and storage

Existing tests in [summaries.preview.test.ts](../tests/summaries/summaries.preview.test.ts) now check that the past-date POST response and its MySQL row contain all three key points and the developer-benefit sentence. The midnight test verifies fewer points and null relevance; the reviewed-page test verifies normal details plus an empty list/null for a headline-only source. The existing save/read test in [daily-summary-repository.test.ts](../tests/daily-summary-repository.test.ts) checks every saved point and the relevance sentence through SQL and repository readback. No tests were added or removed.

All 75 tests passed in the separate database, plus lint, type checking, and build. A separate manual check used the configured remote Ollama with a clearly fictional sample release, saved/read the result in the verified test database, and confirmed three points and a nonempty benefit sentence. Cleanup removed the sample article and daily-summary row. App data and frontend cards were unchanged. Model fact quality remains a manual review concern; structural validation cannot prove claims are true.

Copied-text rule removal: deleted `tests/copied-passage.test.ts` because its two tests exercised only the removed phrase-matching helper. No replacement tests were added. All 75 remaining tests passed in the separate MySQL database, along with lint, type checking, and build. The prompts request original wording; generation no longer checks or warns about a fixed number of matching words.

### Weekly title verification

The existing weekly-generation success test now checks the returned title. Weekly storage tests check the title is saved/read and replaced in the existing content JSON. The weekly POST tests verify the generated title reaches both the database and response. No new tests were added: all 77 passed in the separate database, plus lint, type checking, and build. Browser-controlled saved responses confirmed title display at 320, 768, and 1440 pixels without overflow, unchanged paragraph/date range, and This week in AI for older records lacking a title. Loading the real older saved overview also showed that fallback and made no generation POST. A read-only remote-model sample generated a title successfully. No app overview was overwritten; automatic refresh remains unconnected.

### Saved weekly overview: browser verification

The built frontend and real local Express server read the app's saved weekly overview through GET, displaying December 14–18, 2026. Opening made no generation POSTs. Browser-controlled responses verified the loading message, missing-save message, and failed-read message; none triggered generation. Selecting an older saved daily result kept the same weekly paragraph. At 320, 768, and 1440 pixels there was no horizontal overflow. No model calls or app-database writes occurred. The temporary server was stopped. All 77 existing tests passed in the separate database, plus lint, type checking, and build; no tests were added or changed.

Daily-summary readability refactor: all 64 existing tests passed in the separate MySQL database, including feed-body preference, reviewed-page fallback, headline-only coverage, skipped articles, date selection, and saved-summary behavior. Lint, type checking, and build passed. No tests or assertions were added or changed, and no live Ollama requests were made for this refactor.

Smooth-scroll follow-up: browser checks at 390 and 1440 pixels verified Archive reaches the date section and Today returns to the top with computed `scroll-behavior: smooth`. Reduced-motion preference produced `auto`. Used controlled missing-summary responses. All 61 existing tests, lint, type checking, and build passed.

Navbar blur follow-up: browser styles confirmed 85% background opacity and `blur(4px)` at 320, 768, and 1440 pixels. The header stayed at the top after scrolling, with no horizontal overflow. Controlled missing-summary responses were used for this display check. All 61 existing tests, lint, type checking, and build passed.

Opening-image follow-up: browser checks with controlled missing-summary responses confirmed the supplied image loads at its original 400 × 586 dimensions, appears on desktop from 1024 pixels, and remains hidden on smaller layouts as before. No horizontal overflow at 320, 768, 1024, or 1440 pixels. All 61 existing tests, lint, type checking, and build passed.

Off-white surface follow-up: browser computed colors at 320, 768, and 1440 pixels confirmed `#fafafb` on the footer, unselected tiles, picker, and both day arrows, against the page's `#f4f4f6`. The selected tile stayed blue and there was no horizontal overflow. Controlled missing-summary responses were used for this display check. All 61 existing tests, lint, type checking, and build passed.

Footer spacing follow-up: with controlled missing-summary responses, the date section directly preceded the footer at 320, 768, and 1440 pixels, with no extra spacer or horizontal overflow. A controlled failed read still displayed the error and retry button. All 61 existing tests, lint, type checking, and build passed; no new tests were added.

For the import endpoint alone, run `node --import tsx --test tests/articles/articles.import.test.ts`. Include the MySQL environment described below for its database tests.

Opening the current page only reads saved summaries. Date-strip tiles reuse saved summaries, generating only when missing or regenerating today when its blue dot shows updates; the picker, arrows, and navbar Today action read saved results first and generate only when missing. Latest browser checks are below. Earlier entries record behavior at their original implementation stage. These manual checks are separate from the automated tests.

### Old preview display: removal check

With controlled saved HTTP responses, the browser showed summary cards and the footer without the old preview heading or save-time block. A saved result with no stories showed its explanation in Intelligence Stream. No real Ollama requests were needed. All 61 existing tests passed separately in the test database, plus lint, type checking, and build. No tests were added or changed.

### Saved-first date tiles: follow-up verification

Using the built page with controlled HTTP responses in the browser, repeated clicks on a saved date made no generation POST. A missing date generated once and reused its saved result on the second click. Today's blue dot triggered regeneration; a failed attempt preserved cards and allowed retry. Successful retry cleared the dot, and the next click did not generate again. This check did not call real Ollama or MySQL. Separately, all 61 existing tests passed against the separate MySQL database, along with lint, type checking, and build. No automated tests were added.

### Footer: browser verification

The built frontend was served temporarily with controlled missing-summary responses, without calling MySQL or Ollama. At 320, 390, 768, and 1440 pixels, the footer had no horizontal overflow. Browser styles confirmed pure white (`#ffffff`) against the page's light grey (`#f4f4f6`), one column on phones, and three from 768 pixels. Archive reached the date controls, Today selected today's date, and the logo returned to the top. Missing-summary HTTP 404 messages were expected in this visual check. All 61 existing tests passed separately against the test database, plus lint, type checking, and build. No automated tests were added or changed.

### Date-tile regeneration and faster update checks

Verified through real Express and the separate MySQL database with a local controlled Ollama reply. No timer or global mocks and no new automated tests were added.

| Check | Actual result |
| --- | --- |
| Separate buttons removed | No Generate/Regenerate button remained. Clicking the selected day tile sent POST, saved the result, and cleared the dot. |
| Stored baseline changed | Lowering today's stored article count showed the dot without clicking or refreshing. Displayed text stayed unchanged. |
| New article saved | Adding an article showed the dot without interaction; observed in under a second during this check. Actual timing depends on request speed and browser scheduling. |
| Failure and retry | Failed generation preserved previous cards and the dot. Clicking the tile again after restoring the model succeeded and cleared the dot. |
| Saved-date browsing | Selecting a saved historical date with the picker made no generation POST. |
| Responsive layout | At 320, 768, and 1440 pixels there was no horizontal page overflow. |

All 61 tests passed against the separate database, along with lint, type checking, and build. Temporary samples and servers were removed. An existing historical test row was preserved. The app database, `.env`, backend, and 15-minute collection job were unchanged.

### New-article indicator Task 2: frontend dot

Used removable articles and summaries in the verified separate database. No global or timer mocks were added, and no automated tests changed.

| Check | Actual result |
| --- | --- |
| Matching count | No dot when one article was considered and one was stored. Opening made GET requests only. |
| Normal minute check | Added an article through the import repository while the page stayed open. The dot appeared after about 56 seconds through a GET-only check; displayed text stayed unchanged. No timer was accelerated or mocked. |
| Displayed older version | Saved a newer two-article baseline outside the open page, then dispatched a focus event. The API reported its latest version current, but the dot stayed visible for the older one-article version still on screen. |
| Failure handling | A controlled update-check HTTP 503 kept the dot and previous summary without an error banner. A failed regeneration also kept both. |
| Successful regeneration | Through the real Express/MySQL flow with a local controlled Ollama reply, POST returned 200, the saved count became 2, and the dot cleared when the current count was also 2. Live-model browser sessions were interrupted before this UI assertion could complete, so clearing was confirmed with the controlled reply. |
| Older unknown count | A null baseline returned unknown status and displayed no dot. |
| Responsive and accessible dot | At 320, 390, 768, 1024, 1440, and 1920 pixels, one dot stayed inside today's top-right corner without page overflow. Its glow, contrasting outline, tooltip, and accessible label were present. The mobile screenshot was reviewed. |

Background-failure checks used a controlled HTTP response and dispatched focus events, without replacing fetch or browser globals. Temporary article/summary samples were removed and all temporary servers stopped. All 61 existing tests, lint, type checking, and build passed. App database, `.env`, backend, and the 15-minute collection job were unchanged.

### Empty-day message in the card area

Verified with a removable saved-summary sample in the separate database. Selecting an article-free date after a saved day removed the old cards and displayed exactly one status message inside Intelligence Stream: “No articles are saved for this day, so there are no summaries to display.” Returning to the saved day restored its card. A separate simulated generation failure preserved the previous card and did not display the empty-day message. Checks at 320, 768, and 1440 pixels had no horizontal overflow; the mobile empty-state screenshot was reviewed. All 56 tests, lint, type checking, and build passed. The sample was removed and temporary server stopped. No backend changes or new tests.

### Date navigation: calendar tests

File [tests/date-navigation.test.ts](../tests/date-navigation.test.ts). Both tests use plain date strings, with no database, external services, or timer/global mocks. Run them with `node --import tsx --test tests/date-navigation.test.ts`.

| Test | What it verifies | Expected result |
| --- | --- | --- |
| `date strip contains fourteen days ending with today` | Builds the strip for December 17. | 14 dates, December 4 through 17. |
| `date strip moves its first and last dates forward tomorrow` | Builds the ranges for December 17 and 18. | The first date advances from December 4 to 5; the final date becomes December 18. |

### Date navigation: browser verification

Used removable saved-summary and article samples in the verified separate database. Real remote Ollama summarized controlled sample article text; no app-database rows or `.env` settings were changed. An interrupted browser session was reopened before completing the checks.

| Check | Actual result |
| --- | --- |
| Open page | Only a saved-summary GET request; no generation POST. |
| Select a saved day | GET only; saved content displayed. |
| Select a missing day with a sample article | GET 404, POST 200 through real Ollama, then GET 200 for the saved result. Date controls were disabled and Generating was visible during generation. |
| Failed read | A controlled HTTP 500 from the temporary test server triggered no POST. The previous result stayed visible and the controls recovered. |
| Failed generation and manual retry | An invalid temporary Ollama address caused the expected failure message without changing previous cards. Restoring the real URL and clicking Generate succeeded and showed save times. |
| Empty day | A missing date without articles returned the normal empty-day message, without a retry loop. |
| Picker, arrows, tiles | Previous/Next moved one calendar day; clicking Today in the strip selected its blue tile. Next was disabled at today and the picker had today's maximum date. Older dates remained accessible through the picker. |
| Responsive strip | At 320, 390, 768, 1024, 1440, and 1920 pixels there was no page overflow. Fourteen tiles remained present; smaller layouts scrolled horizontally. Desktop and mobile screenshots were reviewed. |

The rollover arithmetic is covered by the two calendar tests; a live overnight rollover was not observed. The strip refresh code checks once a minute and on focus/visibility changes without mocked timers. Temporary samples were removed and the server stopped. All 56 tests, lint, type checking, and build passed.

### Intelligence Stream Phase 2: summary cards and client-side pagination

Verified in the browser using removable six-story and four-story samples in the separate database, with Ollama unconfigured. An interrupted initial browser session was reopened and the checks below completed. No new automated tests or global mocks were added.

| Check | Actual result |
| --- | --- |
| Six saved stories | Page 1 showed four cards; page 2 showed two, numbered 05 and 06. Total story count remained six. The whole page had at most four article elements; the old duplicate list was removed. |
| Previous/Next | Both directions worked; Previous was disabled on page 1 and Next on page 2. Switching pages sent zero network requests and scrolled to the stream below the sticky navbar. Keyboard Enter also activated Next. |
| Date or saved-version change | Selecting another date reset to page 1. Updating the sample's save time in MySQL and clicking Today to read it again also reset page 2 to page 1. |
| Four-story and empty days | Four cards had no pagination controls. An empty day showed a message, no cards, and no pagination. |
| Missing information | A missing title used Lorem ipsum. A headline-only item kept its coverage label and displayed a summary placeholder. Categories, key points, and relevance areas were marked as placeholders. |
| Original links and metadata | Links preserved saved URLs and opened in a new tab. Existing creation/update times stayed available below. |
| Responsive layout | At 320, 390, 768, 1024, 1440, and 1920 pixels there was no horizontal overflow. Phones used one column; wider screens used two. Mobile page 2 also stayed within the viewport. Desktop stream and mobile card screenshots were reviewed. |

The final browser console showed only the existing missing-favicon 404, with no JavaScript errors. Temporary sample rows were removed and the test server stopped. All 54 existing tests passed with the separate database, along with lint, type checking, and build. App database, `.env`, and backend code were unchanged.

### Intelligence Stream Phase 1: title and grid

Checked the built section at 320, 390, 768, 1024, 1440, and 1920 pixels wide. All sizes had four clearly labeled Lorem ipsum positions, no horizontal overflow, and no real card or pagination controls inside this section. Phones used one column; wider screens used two. The heading showed zero stories without a saved result and six stories from a saved six-story sample, independent of the four preview positions. Desktop and mobile screenshots were reviewed. The existing saved-summary display and date controls remained available below. Selecting the sample date sent only a GET request, with Ollama unconfigured.

The first browser attempt could not locate the section; a fresh navigation loaded it and the responsive checks then passed. Tests used one removable sample in the verified separate database. It was removed and the temporary server stopped. All 54 existing tests, lint, type checking, and build passed. No new automated tests, mocks, dependencies, or application database changes.

### Frontend design Task 3: opening section

After the outer-margin adjustment, rechecked the placeholder layout at the same six widths from 320 to 1920 pixels. Both sides had visible gutters with no horizontal overflow. This follow-up used a temporary server without MySQL settings, so the saved-summary request showed its existing failure message. No database or Ollama verification was part of this styling-only check. Lint, type checking, and build passed; automated tests were not rerun.

Checked the built page at 320, 390, 768, 1024, 1440, and 1920 pixels wide with removable samples in the verified separate database. An image-placeholder overflow found at 1024 pixels was fixed with `w-full`; all six widths then had no horizontal overflow. Phones showed one column, tablets two, and larger screens three. The image placeholder was hidden below 1024 pixels. Desktop and mobile screenshots were reviewed.

The first saved story's title and summary appeared in the opening section. A saved headline-only sample kept its real title and used labeled Lorem ipsum for the missing summary. A day without a saved result showed labeled Lorem ipsum while preserving the real no-saved-summary message below. The Today badge, Archive badge, formatted calendar date, and singular/plural story counts matched the samples. Existing save times and cards remained below the opening section. Date navigation sent GET requests only, with Ollama unconfigured.

All 54 existing tests, lint, type checking, and build passed. No new dependencies, automated tests, or global mocks. Temporary sample rows were removed, the server was stopped, and the app database and `.env` were unchanged.

### Frontend design Task 2: navigation bar

Checked the built navbar at 320, 390, 768, 1440, and 1920 pixels wide using a temporary server connected to the verified separate database. The bar stayed at the top while scrolling, with no horizontal overflow. Mobile kept the logo, name, Today, and Archive on one row; tablet and desktop also showed Daily Briefing. Desktop and mobile navbar screenshots were reviewed.

The diamond rotated from 45 to 225 degrees on hover. With reduced motion enabled (the browser setting for less animation), it stayed at 45 degrees with no transition. Keyboard focus had a visible outline. Today selected the PC's current date and sent a saved-summary GET request. Archive reached the date picker; the logo returned to the page top. These actions sent no generation POST requests, and Ollama was unconfigured. Console messages were expected 404s for dates without saved results, with no JavaScript errors observed.

All 54 existing tests passed with the separate database, along with lint, type checking, and build. No new tests, global mocks, or dependencies were added. No sample rows were needed; the temporary server was stopped and local `.env` settings were unchanged.

### Frontend design Task 1: visual foundation

Checked the built page at 320, 390, 768, and 1440 pixels wide using a removable sample in the separate MySQL database. All sizes showed the pale background, monospaced body text, sans-serif headings, thin borders, and header grid with no horizontal overflow. The generation button remained 44 pixels tall. Keyboard focus showed a blue outline. Saved cards, both save times, original link destinations, and the missing-day message remained available. Desktop and mobile screenshots were reviewed.

The browser console contained expected 404s for days without saved summaries and the existing missing favicon; no JavaScript errors were observed. No generation request or remote Ollama call was needed for this styling check. The sample row was removed and the temporary server stopped. All 54 existing tests passed with the separate database, along with lint, type checking, and build. No tests were added for the styling-only change.

### Saved summaries Task 4: browser check

Verified December 17, 2026, using the built page and a temporary Express server connected to the separate MySQL database. Sample saved results were clearly labeled. The original test rows were restored, the temporary server stopped, and `.env` and the app database were unchanged.

| Check | Actual result |
| --- | --- |
| Open the page with Ollama unavailable | Today's saved sample loaded with GET only. No generation request was sent. |
| Choose December 10 | Its saved result loaded through GET with two visible save times. |
| Click Regenerate while Ollama is unavailable | POST returned HTTP 500. The error appeared; previous content and save times stayed unchanged and retry remained available. The test used an invalid local Ollama address, not a real remote outage. |
| Restore Ollama and click Regenerate | Real remote Ollama returned two December 10 summaries. The page read the saved result again. The original save time stayed the same and the update time changed. |
| Reload and select December 10 again with Ollama unavailable | Only GET requests were sent. The summaries, original links, and save times were exactly the same. |
| Select a date without a saved result | GET returned 404. The page cleared the previous cards and showed the no-saved-summary message with Generate summary available. |
| Manually generate for a day without articles | The existing empty-day message appeared; no summary was created. |
| Use a 390-pixel mobile viewport | Both cards, original links, and save times remained available with no horizontal overflow. |

No new automated tests or mocks were added for this UI task. The existing 54 tests passed with the separate database; lint, type checking, and build passed.

### Reliability pass Task 3: browser check

Verified on December 17, 2026, using the built page, temporary Express server, saved app articles, and real remote Ollama. No article rows or local `.env` settings were changed.

| Check | Actual result |
| --- | --- |
| Generate for `2026-12-10` | HTTP 200; two DeepMind article cards displayed with summaries and original links. |
| Make Ollama unavailable in the temporary server process | Pointed its Ollama URL at `http://127.0.0.1:1`. Node rejected the fetch with `bad port`; Express logged the error and returned HTTP 500. The page displayed its error message, kept the previous preview text exactly unchanged, and enabled retry. This checks the fetch-failure path, not a real remote outage or timeout. |
| Restore the original Ollama URL and click **Generate preview** again | HTTP 200; two fresh summaries replaced the previous preview and the error cleared. |

The temporary server was stopped afterward. These are manual checks; no automated tests or application code were changed.

Open PowerShell in the project root with the project's npm dependencies installed.

```powershell
npm.cmd test
```

With `MYSQL_TEST_DATABASE` unset, this runs all tests that work without MySQL. To run the tests for a single file, pass its path:

```powershell
node --import tsx --test tests/sources/sources.create.test.ts
```

Use any test file linked below in place of that path.

To run a single test, match part of its name:

```powershell
node --import tsx --test --test-name-pattern="rejects an HTTP feed URL" tests/sources/sources.create.test.ts
```

### Include the MySQL tests

1. Create a separate MySQL database for tests. In MySQL Workbench, select it and run [migration 001](../db/migrations/001_create_sources.sql), [migration 002](../db/migrations/002_create_articles.sql), [migration 003](../db/migrations/003_add_article_body.sql), [migration 004](../db/migrations/004_create_daily_summaries.sql), [migration 005](../db/migrations/005_add_summary_article_count.sql), and [migration 006](../db/migrations/006_create_weekly_summaries.sql) in order. Run each migration only once.
2. In your local `.env`, use `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, and `MYSQL_PASSWORD` for an account that can read, insert, update, and delete rows in the test database. Keep `MYSQL_DATABASE` set to the regular app database. Use [the settings template](../.env.example) for the variable names.
3. Set `MYSQL_TEST_DATABASE` to the separate database name and run the suite. The clean database `ai_daily_brief_weekly_test_4a291b75` already has all six migrations and was used for the latest full verification:

```powershell
$env:MYSQL_TEST_DATABASE = 'your_separate_test_database'
node --env-file=.env --import tsx --test "tests/**/*.test.ts"
Remove-Item Env:MYSQL_TEST_DATABASE
```

To run one endpoint with MySQL, use its file path in place of `"tests/**/*.test.ts"`. The tests reject a test database name that matches the app database, confirm which database MySQL selected before writing, and clean up their own sample rows.

## Health

### GET /api/health

File: [tests/health/health.get.test.ts](../tests/health/health.get.test.ts)

| Test name | What it checks | Expected result | Needs |
| --- | --- | --- | --- |
| `GET /api/health returns ok without service credentials` | Express can answer a health check without service credentials. | `200`. The response has one field, `status`, with the value `ok`. | No database or external service |

## Sources

### POST /api/sources

File: [tests/sources/sources.create.test.ts](../tests/sources/sources.create.test.ts)

| Test name | What it checks | Expected result | Needs |
| --- | --- | --- | --- |
| `POST /api/sources rejects an enabled flag in the input` | The caller cannot enable a source while creating it. | `400` | No database |
| `POST /api/sources rejects an HTTP feed URL (URL should use HTTPS not HTTP)` | Feed URLs must use HTTPS. | `400` | No database |
| `POST /api/sources rejects a feed URL with credentials` | The feed URL cannot contain a username or password. | `400` | No database |
| `POST /api/sources rejects a GitHub location without an owner` | A repository must be entered as `owner/repo`. | `400` | No database |
| `POST /api/sources rejects a request from another origin` | A request marked as coming from another website is blocked. | `403` | No database |
| `POST /api/sources rejects a nonlocal Host header` | A request addressed to a nonlocal host is blocked. | `403` | No database |
| `POST /api/sources rejects malformed JSON` | A broken JSON request is rejected. | `400` | No database |
| `POST /api/sources rejects a body over the size limit` | The API refuses an oversized request. | `413` | No database |
| `POST /api/sources returns 503 without a database` | A valid request gets a clear error when MySQL is unconfigured. | `503` with only the database-unavailable error. | No database |
| `POST /api/sources saves a new feed as disabled` | A valid feed is saved and starts disabled. | `201` with a positive integer ID. MySQL contains one row with that ID, the trimmed name, the feed type, the URL, and the disabled flag. | MySQL |
| `POST /api/sources saves a GitHub location in lowercase` | A valid GitHub repository is saved in a consistent format. | `201`. MySQL contains one row for the returned ID with the name, GitHub type, lowercase location, and disabled flag. | MySQL |
| `POST /api/sources rejects a duplicate feed with a different fragment` | Changing the part after `#` does not make a feed a different source. | `409` with the duplicate-location error. | MySQL |

### PATCH /api/sources/:id

File: [tests/sources/sources.update.test.ts](../tests/sources/sources.update.test.ts)

`:id` stands for the saved source's ID.

| Test name | What it checks | Expected result | Needs |
| --- | --- | --- | --- |
| `PATCH /api/sources rejects source ID zero` | Zero is not a valid source ID. | `400` | No database |
| `PATCH /api/sources rejects an empty edit` | An edit must contain at least one field to update. | `400` | No database |
| `PATCH /api/sources returns 503 without a database` | A valid edit fails when MySQL is unconfigured. | `503` | No database |
| `PATCH /api/sources saves the new name and keeps retrieval history` | Renaming keeps the results of earlier source checks. | `200`. The same MySQL row has the new name, original type and URL, enabled flag, existing error, and a previous success time. | MySQL |
| `PATCH /api/sources saves the new location and resets retrieval history` | Changing the URL makes the source start fresh. | `200`. The same MySQL row has the new URL, original name and type, disabled flag, and cleared error and success time. | MySQL |
| `PATCH /api/sources rejects a duplicate location without saving the edit` | Editing a source to use another source's URL is rejected. | `409` with the duplicate-location error. MySQL still shows the original name and URL. | MySQL |
| `PATCH /api/sources rejects edits to a preset source` | The endpoint refuses to edit a built-in source. | `404` | MySQL |
| `PATCH /api/sources rejects edits to a removed source` | The endpoint refuses to edit a source marked as removed. | `404` | MySQL |

## Settings and Ollama

File: [tests/phase-one.test.ts](../tests/phase-one.test.ts)

These tests check internal code directly. The Ollama checks start a temporary local server that supplies the test replies.

| Test name | What it checks | Expected result | Needs |
| --- | --- | --- | --- |
| `configuration reads environment settings with defaults and optional Ollama` | Reads supplied settings, applies defaults, and leaves Ollama unconfigured when settings are incomplete. | Supplied ports and time zone are returned. A numeric typo falls back to the default. | No database or external service |
| `Ollama uses the configured API prefix and optional authentication` | The model check uses the configured path and sends a custom authentication header. | The stand-in accepts the request at `/proxy/api/tags`. The listed model passes and a missing model is rejected. | Local stand-in only |
| `Ollama bounds retries and rejects invalid responses and timeouts` | The model check handles a temporary failure, a broken reply, and a server that never answers. | It retries once after a `503` and rejects the second reply as invalid. A request that never gets a reply times out. | Local stand-in only |

## RSS client

File: [tests/rss-client.test.ts](../tests/rss-client.test.ts)

These tests call `fetchRssArticles()` with controlled fetch replies or call `parseRssArticles()` with sample XML. They require no database or live feed.

| Test name | What it checks | Expected result |
| --- | --- | --- |
| `RSS client fetches the predefined MCP URL with a ten-second timeout` | The client uses the predefined address and passes a 10-second timeout to fetch. | It makes one request and returns the expected article. |
| `RSS client rejects an unknown feed before making a request` | The caller cannot supply its own feed URL. | The client returns an error without making a network request. |
| `RSS client passes through a feed download timeout` | The caller can tell when fetch timed out. | The result rejects with a timeout error. |
| `RSS client rejects feed text over the size limit` | The client checks the text length before parsing it. | The result rejects when the text exceeds the limit. |
| `RSS client reports an unsuccessful HTTP status` | The client checks the server's HTTP status before reading the feed. | A `503` reply produces an error with that status. |
| `RSS parser turns sample items into article objects` | The parser extracts article fields and handles missing optional values. | Two article objects have the expected source, titles, URLs, date, and excerpt. Missing optional values are `null`. |
| `RSS parser skips items without a usable title or link` | Entries missing required fields or using a relative or non-web link are skipped. | The result contains only the usable article. |
| `RSS parser throws an error for malformed sample XML` | Broken XML stops article extraction. | The parser's error reaches the caller. |

## Article storage

File: [tests/article-repository.test.ts](../tests/article-repository.test.ts)

| Test name | What it checks | Expected result | Needs |
| --- | --- | --- | --- |
| `saving the same RSS article twice keeps one row and fills in a missing feed body` | The repository imports the same URL again when a body becomes available. | MySQL keeps one row with the original fields and fills in the missing body. | MySQL |

## Summaries

### GET /api/summaries/weekly

File: [tests/summaries/summaries.weekly.get.test.ts](../tests/summaries/summaries.weekly.get.test.ts). Requires a separate MySQL database with migrations through 006. Ollama is unconfigured. Setup refuses to overwrite an existing current-week `Etc/UTC` row; cleanup removes only the key reserved after that check.

| Test name | What it verifies | Expected result |
| --- | --- | --- |
| `GET weekly returns the saved overview without Ollama configured` | Loads the current week's paragraph, links, date range, and timestamps. | HTTP 200 with the stored fields; no generation. |
| `GET weekly returns 404 when this week has no saved overview` | Reads a missing current-week row. | HTTP 404 with a clear missing-overview error. |

The GET endpoint changes no database rows. Setup inserts a sample for the saved-result test and removes it afterward.

### POST /api/summaries/weekly

File: [tests/summaries/summaries.weekly.post.test.ts](../tests/summaries/summaries.weekly.post.test.ts). Requires the separate database through migration 006 and starts its own local Ollama HTTP stand-in. No globals are mocked. Setup reserves the current New York weekly key only if unused, adds a uniquely named article, and refuses existing bodyless weekly articles so tests do not fetch live pages. Use a clean test database if this safeguard fails; do not delete unrelated data. Cleanup removes the reserved weekly row and its own sample article.

| Test name | What it verifies | Expected result |
| --- | --- | --- |
| `POST weekly generates and saves a missing overview` | Creates the overview and checks the row exists before inspecting its date range, time zone, paragraph, and original link fields. | HTTP 200; one complete saved result matching the response. |
| `POST weekly reuses today’s saved overview without Ollama configured` | Sends `{}` after today's result is already saved. | HTTP 200 with the existing paragraph and unchanged update time. |
| `POST weekly refreshes an overview with an older through-date` | Sends `{}` with an older saved date. | HTTP 200 with the replacement saved through today. |
| `POST weekly refresh true replaces an overview already saved today` | Explicitly requests replacement with `{"refresh":true}`. | HTTP 200 with new generated text saved to the same weekly key. |
| `POST weekly preserves saved content and times when Ollama fails` | The local stand-in returns HTTP 503 during refresh. | Express returns HTTP 500; saved paragraph and both timestamps remain unchanged. |

Run either file with `node --env-file-if-exists=.env --import tsx --test tests/summaries/summaries.weekly.get.test.ts` or replace `get` with `post`. The final full run used clean database `ai_daily_brief_weekly_test_4a291b75`: all 77 tests passed without skips, plus lint, type checking, and build. Manual requests also confirmed a string refresh flag and malformed JSON return 400. The expected Ollama failure test logs its error in the terminal; that log does not indicate a failed test. Postman instructions are in the [weekly API section](API.md#weekly-overview).

### Weekly article read (no endpoint yet)

File: [tests/weekly-articles.test.ts](../tests/weekly-articles.test.ts). Run just this file with `node --env-file-if-exists=.env --import tsx --test tests/weekly-articles.test.ts`, using `MYSQL_TEST_DATABASE` as described below. All three tests require the separate MySQL database, not Ollama or live feeds. Setup saves six uniquely labeled samples; cleanup removes only those samples. The weekly read itself changes no database rows.

| Test name | What it checks | Expected result |
| --- | --- | --- |
| `weekly articles include Monday midnight through the end of today in New York` | Both weekly date boundaries, undated exclusions, newest-first order, and retained feed text. | Only the Monday-midnight and Thursday-end samples are returned for Thursday, December 17. |
| `Monday starts a new weekly article range` | A Monday read excludes the previous week and later days. | Only the Monday-midnight sample is returned. |
| `weekly articles use the supplied time zone to decide which day an article belongs to` | The same timestamp can belong to different local days. | Tokyo includes both Monday samples, including one that was still Sunday in New York. |

### Weekly overview storage (no endpoint yet)

File: [tests/weekly-summary-repository.test.ts](../tests/weekly-summary-repository.test.ts). Run `node --env-file-if-exists=.env --import tsx --test tests/weekly-summary-repository.test.ts` with `MYSQL_TEST_DATABASE` configured as described below. Requires the verified separate MySQL database with migration 006 applied. No Ollama or other external service is needed. Setup verifies database selection; cleanup removes only the unique storage key reserved for these tests and closes the pool.

| Test name | What it checks | Expected result |
| --- | --- | --- |
| `saving a weekly overview preserves the paragraph, links, and date range` | SQL confirms the row exists before checking all supplied content and dates; readback confirms metadata and timestamps. | One row with the original paragraph, link title/URL/publisher, Monday, through-date, time zone, and equal first-save timestamps. |
| `saving a weekly overview again updates one row and preserves its creation time` | Replaces a saved overview for the same Monday and time zone. | One row, updated paragraph/links/through-date, unchanged creation time, and an update time at or after creation. |
| `reading a week without a saved overview returns null` | Reads a week without a row under the test's unique key. | `null`; no row is written. |

Migration 006 was applied to the separate MySQL 8.0.41 database only. All 70 tests passed with no skips, plus lint, type checking, and build. A read-only cleanup check confirmed zero rows remained in the new weekly table. The app database was not changed.

### Weekly overview generation (no endpoint yet)

Language-quality follow-up: several direct, read-only remote-model trials used the saved weekly articles and revised plain-language prompts. `qwen2.5:7b-instruct` still produced jargon and list-like prose; readability is not verified as fixed. Input-shortening and style-example experiments were discarded, leaving the existing text selection intact. Official article checks showed why support upgrades and preview availability need careful wording. No saved weekly content or model configuration changed. All 77 functional tests, lint, type checking, and build passed; these checks do not establish narrative quality or factual accuracy.

File: [tests/weekly-summary.test.ts](../tests/weekly-summary.test.ts). Run `node --import tsx --test tests/weekly-summary.test.ts`. Setup starts a local HTTP stand-in for Ollama; cleanup closes it. No database, live feed, or remote model is required, and no globals are mocked. These tests change no database rows.

| Test name | What it checks | Expected result |
| --- | --- | --- |
| `weekly overview combines article text and preserves the background source links` | Two saved bodies are sent through `/api/chat`, and links come from the original inputs. | Returns the model's paragraph and both original background-source links. |
| `weekly overview reports unavailable article text without calling Ollama` | An unreadable, unreviewed page provides no evidence. | Returns the missing-text message and no sources; the stand-in receives nothing. |
| `weekly overview rejects an invalid Ollama reply` | The model returns a number instead of summary text. | Zod rejects the response. |

Live verification used the configured remote Ollama and six saved articles for December 14–18, 2026, in America/New_York. It produced a paragraph and six original background links. An initial model-selected ID approach misattributed some links, so the final simpler function preserves all readable input links directly. Nothing was saved to MySQL. All 67 tests passed with the separate test database, plus lint, type checking, and build. Model wording and factual accuracy still require review; the automated tests check the data flow and response structure.

### GET /api/summaries/:date/updates

File [tests/summaries/summaries.updates.test.ts](../tests/summaries/summaries.updates.test.ts). These use a local Express server with Ollama unconfigured. Database tests require the verified separate database and migrations through 005. Setup saves sample articles and summary counts; cleanup removes only their unique sample publisher's records. The endpoint itself writes nothing and contacts no external service. It reads the same article storage used by the existing 15-minute job.

| Test | What it verifies | Expected result | Needs |
| --- | --- | --- | --- |
| `GET summary updates reports no new articles when the input count matches` | One article was considered even though the saved result has no displayed cards. | HTTP 200, saved/current counts both 1, `hasNewArticles: false`. | Separate MySQL database |
| `GET summary updates detects another article saved by the import repository` | Saves one additional article through `saveArticle()`, then checks updates. SQL verifies the new row exists and all article fields were saved. | HTTP 200, saved count 1, current count 2, `hasNewArticles: true`. | Separate MySQL database |
| `GET summary updates reports an unknown baseline for an older summary` | Checks a summary whose input count is null. | HTTP 200, current count 1; saved count and update flag are null. | Separate MySQL database |
| `GET summary updates returns 404 when no summary is saved` | Requests a date without a saved summary. | HTTP 404 with the missing-summary error. | Separate MySQL database |
| `GET summary updates rejects an invalid date` | Requests February 30. | HTTP 400 with a date-format message. | No database |

With the test environment above configured, run only this endpoint using `node --env-file-if-exists=.env --import tsx --test tests/summaries/summaries.updates.test.ts`.

Existing daily-summary repository tests now verify that the supplied count is stored/read and replaced on a successful save. The preview tests verify SQL counts of two for the midnight-boundary input and one for the explicit-date input. The saved-summary GET test confirms a legacy fixture returns `articleCount: null`. These extend existing tests without additional mocks.

Manual separate-database checks verified migration 005 preserves an existing summary's content and creation time, assigning it a null baseline. A temporary API lifecycle check then confirmed false → true → false after adding an article and saving an updated count, with saved content/count/timestamps unchanged by the GET check itself. Fixtures were removed and temporary servers stopped. All 61 tests, lint, type checking, and build passed. No feed downloads or Ollama requests were made.

### GET /api/summaries/:date

File [tests/summaries/summaries.get.test.ts](../tests/summaries/summaries.get.test.ts). Setup starts a local Express server with Ollama unconfigured. Database tests use the verified separate MySQL database with migrations through 005 applied. Setup inserts one sample summary; cleanup removes only that sample. The GET request reads data without changing it. No global mocks or external services are used.

| Test | What it verifies | Expected result | Needs |
| --- | --- | --- | --- |
| `GET saved summary returns the stored content without configured Ollama` | Reads a sample and compares every content field and both save times with MySQL. | HTTP 200 with the saved date, configured time zone, heading, summary, source details, original link, and timestamps. | Separate MySQL database |
| `GET saved summary returns 404 when the date has no saved result` | Requests a day without a saved summary. | HTTP 404 with `No saved summary for that date.` | Separate MySQL database |
| `GET saved summary rejects an invalid calendar date` | Requests February 30. | HTTP 400 with a date-format message. | No database |

Run this endpoint's tests with the test environment above: `node --env-file-if-exists=.env --import tsx --test tests/summaries/summaries.get.test.ts`.

### Daily summary storage

File [tests/daily-summary-repository.test.ts](../tests/daily-summary-repository.test.ts). These are database-function tests, not endpoint tests. They require the separate MySQL database with migrations through 005 applied. No Ollama or internet access is needed. A unique test-only time-zone key isolates the sample rows, and cleanup removes only those rows. The repository stores the supplied key; checking a real time-zone name belongs to the caller.

| Test | What it verifies | Expected result |
| --- | --- | --- |
| `saving a daily summary preserves its content and original links` | Saves a sample, checks the row exists and all content fields were stored, then reads it through the repository. | One row with the expected date, time-zone key, heading, text, source details, original link, and save times. |
| `saving a daily summary again updates one row and keeps its creation time` | Saves replacement content for the same date and time-zone key. | One row with the new content, unchanged creation time, and an update time no earlier than creation. |
| `reading a day without a saved summary returns null` | Reads a date that was not saved. | `null`; no row is written. |

To run only these tests, use the test environment settings above and run `node --env-file-if-exists=.env --import tsx --test tests/daily-summary-repository.test.ts`.

The plain-string copying checks are documented under [Copied passage comparison](#copied-passage-comparison).

### POST /api/summaries/preview

File [tests/summaries/summaries.preview.test.ts](../tests/summaries/summaries.preview.test.ts)

The three database-backed endpoint tests use the separate MySQL test database and a stand-in reply for Ollama. Successful generation reads articles and saves the preview; the success tests verify the saved content with SQL. Cleanup removes their sample articles and summaries identified by the unique sample publisher. The service tests below use sample text and require no database or internet connection.

| Test | What it checks | Expected result |
| --- | --- | --- |
| `Today includes articles from local midnight up to the next local midnight` | Checks both New York midnight boundaries and leaves out undated articles. | HTTP 200. Ollama receives the two articles within the day; Express returns their original links and saves one result under the New York calendar date with the expected heading, text, and links. |
| `Today returns an empty preview without calling Ollama when the date has no articles` | Checks a day with no saved articles. | HTTP 200 with a message, no summary or links, and zero Ollama calls. |
| `Today uses feed text first, reads a reviewed page, and labels an unavailable page` | Uses sample transcription and AlphaFold content and an unavailable page. | Feed body avoids a page request, the reviewed page supplies text, the preview joins the release and availability sentences, and the unavailable link is labeled **Headline only**. |
| `Today shows a message when the model skips every article` | Ollama finds no concrete developer update. | The preview says **No developer-relevant updates today**. |
| `Preview accepts a past date in the configured time zone` | A December 11 UTC timestamp belongs to December 10 in New York. Requires the separate MySQL database. | The December 10 request includes the article and labels the requested date. SQL confirms one saved result with every returned content field and original source details. |
| `Preview rejects an impossible calendar date` | Sends February 30. Requires no database or external service. | HTTP 400 with a date-format message. |

Saved-summary Task 2 also had a one-off failure check against the verified separate database. A local HTTP server returned 503 instead of an Ollama reply. The preview endpoint returned a safe HTTP 500, and the previous saved content and timestamps remained exactly unchanged. The temporary servers and sample rows were cleaned up. No new global mocks or automated tests were added for this check.

## Articles

### Automatic collection page

Manually verified that the Feed selector and Import articles button are absent and the automatic schedule explanation is visible. The date form still sends December 10 requests to Express. Live December 10 attempts timed out at the configured 60-second Ollama limit. A retry with a temporary 120-second limit failed to connect to the remote Ollama server. Successful live output could not be reconfirmed; local .env settings were unchanged.

### Periodic feed checks

These checks are manual during the MVP. They require configured MySQL, internet access to both feeds, and Express running. The timer-heavy automated tests were removed.

- [ ] Start the app with `npm.cmd run dev`. Confirm the terminal reports an import result for MCP and DeepMind before the API listening message.
- [ ] Leave Express running. About 15 minutes after startup finishes, confirm another result appears for both feeds.
- [ ] Leave it running for another cycle. Confirm collection continues and previously saved articles are reported as skipped.
- [ ] Compare the completion times of consecutive cycles. Each cycle should finish before the next 15-minute wait begins. This is a basic manual check, not a controlled slow-download test.
- [ ] Stop the app with Ctrl+C. Confirm the terminal returns to its prompt and no further collection messages appear.

If a feed fails during these checks, confirm its error is logged, the other feed is attempted, and a later cycle still runs.

### Startup import database tests

File [tests/startup-import.test.ts](../tests/startup-import.test.ts). Both tests require the separate MySQL test database and use controlled RSS replies. Cleanup removes their sample URLs.

| Test | What it verifies | Expected result |
| --- | --- | --- |
| `startup imports both feeds and skips duplicates on a second run` | Runs startup collection twice and reads the stored rows. | First run saves each sample, second skips each sample, and MySQL has one row per URL with the expected title and publisher. |
| `startup continues with DeepMind when MCP fails` | Simulates a failed MCP download. | MCP failure is logged and the DeepMind sample is still saved. |

Manual browser checks used both live feeds through Express. Repeated imports skipped 30 MCP and 100 DeepMind articles already saved. A simulated failure showed the retry message, and retrying the live DeepMind import succeeded. While importing, the selector and request buttons were disabled. At a 390-pixel viewport the page had no horizontal overflow. The existing automatic summary request returned HTTP 500 during this session, independently of the successful imports.

### POST /api/articles/import

File [tests/articles/articles.import.test.ts](../tests/articles/articles.import.test.ts).

These tests use a real local Express server and controlled RSS replies. The MySQL tests verify the separate database before writing and remove only their sample URLs afterward. No external service is required.

| Test | What it verifies | Expected result | Needs |
| --- | --- | --- | --- |
| `POST /api/articles/import saves mcp and skips it on a second import` | Imports the same sample twice and reads it back. | HTTP 200. One saved, then one skipped. Exactly one row with the expected title, URL, source, date, excerpt, and body. | Separate MySQL database |
| `POST /api/articles/import saves deepmind and skips it on a second import` | Imports the DeepMind sample twice and reads it back. | HTTP 200. One saved, then one skipped. One row has the expected fields and a null body for this teaser-only sample. | Separate MySQL database |
| `POST /api/articles/import rejects an unknown feed` | Sends an unsupported feed ID. | HTTP 400 naming the supported feeds. | No database |
| `POST /api/articles/import rejects another browser origin` | Sends a request from another site. | HTTP 403. | No database |
| `POST /api/articles/import reports a feed download failure` | Simulates a 503 from the feed. | HTTP 500 with safe error text and zero completed counts. | No database |
