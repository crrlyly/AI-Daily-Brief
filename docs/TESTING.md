# Testing

This guide lists what the automated tests check and what each one expects. The API tests start their own temporary Express server. The **Needs** column shows when a test also needs a separate MySQL database. The suite uses a local stand-in for Ollama and makes no calls to remote services.

## Run the tests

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

1. Create a separate MySQL database for tests. In MySQL Workbench, select it and run [migration 001](../db/migrations/001_create_sources.sql), the SQL file that creates the `sources` table.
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
| `configuration allows an empty local setup and rejects invalid fields without exposing values` | Empty settings get defaults. Invalid settings report the field that needs attention. | An empty setup uses port `3000` and leaves Ollama unconfigured. Invalid settings are rejected, and the URL error omits the sample password. | No database or external service |
| `Ollama uses the configured API prefix and optional authentication` | The model check uses the configured path and sends a custom authentication header. | The stand-in accepts the request at `/proxy/api/tags`. The listed model passes and a missing model is rejected. | Local stand-in only |
| `Ollama bounds retries and rejects invalid responses and timeouts` | The model check handles a temporary failure, a broken reply, and a server that never answers. | It retries once after a `503` and rejects the second reply as invalid. A request that never gets a reply times out. | Local stand-in only |

## RSS client

File: [tests/rss-client.test.ts](../tests/rss-client.test.ts)

These tests call `checkRssFeed()`, which uses the secure download client before validating the RSS. Controlled hostname lookups and HTTPS replies let the tests check both parts without a database or live feed.

| Test name | What it checks | Expected result |
| --- | --- | --- |
| `RSS client uses the checked IP and original hostname on both sides of a redirect` | Each hop uses its own checked address and keeps the website name for the HTTPS certificate check. | The valid feed passes, and the recorded connection options match both destinations. |
| `RSS client blocks a private address returned for the redirect host` | The client checks where a redirect leads before it connects. | The check fails with a public-address error after only the first request. |
| `RSS client stops after three redirects` | The client limits how many times it follows a new address. | A fourth redirect returns an error. |
| `RSS client rejects malformed XML` | Broken tags are rejected even when the server returns HTTP 200. | The check returns an unreadable-RSS error. |
| `RSS client rejects an XML document type declaration` | The client refuses an extra XML declaration that can refer to another file. | The check returns an unreadable-RSS error. |
| `RSS client rejects a download over one MiB without a size header` | The client counts received bytes even when the reply gives no size. | The check stops with a download-limit error. |
| `RSS client times out when the hostname lookup does not finish` | A slow hostname lookup uses the same time limit as the download. | The check times out after 10 seconds without starting an HTTPS request. |
