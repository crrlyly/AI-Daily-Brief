# Testing

This guide lists what the automated tests check and what each one expects. The API tests start their own temporary Express server. The **Needs** column shows when a test also needs a separate MySQL database. The suite uses a local stand-in for Ollama and makes no calls to remote services.

Database tests load `tests/helpers/test-environment.ts` before the shared pool. It rejects a test database name matching the app database and selects the test database for that test process. Setup also checks `SELECT DATABASE()` before writing fixtures. Database-unavailable tests simulate failed pool calls, and cleanup closes the pool with `db.end()`.

## Run the tests

The browser preview was manually checked at desktop and mobile sizes. Opening the page automatically requested today without a date in the request body and displayed the real empty-day message. A real December 10 request displayed two summaries from saved articles through Express and remote Ollama. The loading state disabled the form. A day with no articles showed the server's message. A simulated HTTP 500 displayed an error, kept the previous preview, and allowed a successful retry. Original source links were preserved. These are manual checks, separate from the automated tests below.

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

1. Create a separate MySQL database for tests. In MySQL Workbench, select it and run [migration 001](../db/migrations/001_create_sources.sql), [migration 002](../db/migrations/002_create_articles.sql), and [migration 003](../db/migrations/003_add_article_body.sql) in order.
2. In your local `.env`, use `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, and `MYSQL_PASSWORD` for an account that can read, insert, update, and delete rows in the test database. Keep `MYSQL_DATABASE` set to the regular app database. Use [the settings template](../.env.example) for the variable names.
3. Set `MYSQL_TEST_DATABASE` to the separate database name and run the suite:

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

The existing preview test file also covers two copying checks. These use simulated Ollama replies and need no database or external service.

| Test | What it verifies | Expected result |
| --- | --- | --- |
| Preview rejects twelve consecutive copied words | Copying is caught despite case and punctuation differences. | The preview fails with a copied-passage error. |
| Preview accepts a summary rewritten in different words | A paraphrase passes the check. | The preview contains the rewritten summary. |

### POST /api/summaries/preview

File [tests/summaries/summaries.preview.test.ts](../tests/summaries/summaries.preview.test.ts)

The two endpoint tests use the separate MySQL test database and a stand-in reply for Ollama. The preview only reads articles. Test cleanup removes the sample rows. The service tests below use sample text and require no database or internet connection.

| Test | What it checks | Expected result |
| --- | --- | --- |
| `Today includes articles from local midnight up to the next local midnight` | Checks both New York midnight boundaries and leaves out undated articles. | HTTP 200. Ollama receives the two articles within the day, and Express returns the summary with their original links. |
| `Today returns an empty preview without calling Ollama when the date has no articles` | Checks a day with no saved articles. | HTTP 200 with a message, no summary or links, and zero Ollama calls. |
| `Today uses feed text first, reads a reviewed page, and labels an unavailable page` | Uses sample transcription and AlphaFold content and an unavailable page. | Feed body avoids a page request, the reviewed page supplies text, the preview joins the release and availability sentences, and the unavailable link is labeled **Headline only**. |
| `Today shows a message when the model skips every article` | Ollama finds no concrete developer update. | The preview says **No developer-relevant updates today**. |
| `Preview accepts a past date in the configured time zone` | A December 11 UTC timestamp belongs to December 10 in New York. Requires the separate MySQL database. | The December 10 request includes the article and labels the requested date. |
| `Preview rejects an impossible calendar date` | Sends February 30. Requires no database or external service. | HTTP 400 with a date-format message. |
