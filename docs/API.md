# API

The API is how the browser asks Express to do something. A **route** combines an HTTP method such as `GET` with a path such as `/api/health`.

## Implemented

### Import feed articles

Send `POST /api/articles/import` from the local app or PowerShell with JSON `{"feedId":"mcp"}` or `{"feedId":"deepmind"}`. Express looks up the predefined RSS URL and saves all usable items currently in the feed, including older articles.

A successful request returns HTTP 200 with counts such as `{"saved":5,"skipped":25}`. Existing article URLs count as skipped. Invalid feed IDs return 400, and requests from another browser origin return 403. A feed or database failure returns 500 with a safe error and the counts completed so far. Retrying skips articles already saved.

| Route | Behavior |
| --- | --- |
| `GET /api/health` | Returns HTTP 200 (OK) and `{"status":"ok"}` when Express is reachable. To check MySQL and Ollama, run the separate connection command in the [README](../README.md). |
| `POST /api/sources` | Adds a custom source and returns HTTP 201 (Created). The new source starts disabled. |
| `PATCH /api/sources/:id` | Updates the name or location of a custom source and returns HTTP 200 (OK). |
| `POST /api/summaries/preview` | Previews a summary of saved articles published today, with original links. |

For example, opening [the health route](http://127.0.0.1:5173/api/health) while the development app is running shows the same JSON the browser reads. Unknown API routes return HTTP 404 (Not Found) with a JSON error.

### Weekly overview

Both endpoints use the current Monday through today in `NEWSLETTER_TIME_ZONE`. They do not accept a historical date. Start Express, then use the following requests in Postman, replacing port 3000 if `APP_PORT` differs.

| Method and URL | Postman body | Result |
| --- | --- | --- |
| `GET http://127.0.0.1:3000/api/summaries/weekly` | None | Reads this week's saved overview without Ollama or writes. Returns 404 if missing. |
| `POST http://127.0.0.1:3000/api/summaries/weekly` | Body → raw → JSON: `{}` | Reuses a result whose `throughDate` is today; otherwise generates, saves, and returns one. |
| Same POST | Body → raw → JSON: `{"refresh":true}` | Generates a replacement even if a result is already saved through today. |

Successful saves and reads return `weekStart`, `throughDate`, `timeZone`, `content` (the weekly title, paragraph, and original background-source links), `createdAt`, and `updatedAt`. A replacement keeps `createdAt`. New generations include `content.title`; older saves without a title remain readable and display This week in AI. Use a manual refresh POST to add a generated title to an existing saved overview. Source links identify readable background articles; they are not sentence-level citations.

Try POST with `{}`, then GET. Repeat POST with `{}`: `updatedAt` should remain unchanged and Ollama is not called. POST with `{"refresh":true}` requests a replacement. Opening the website reads the saved overview with GET only. Automatic generation/refresh through POST remains for Task 5 Step 2. A new Monday uses a new weekly row. An overview saved through an earlier day is refreshed on the next normal POST.

Invalid fields or a non-boolean `refresh` return 400. The POST reuses the existing local-caller and small-JSON restrictions. A cached result can be read/reused even with Ollama unconfigured. Missing Ollama configuration or no readable article text returns 503 when generation is needed. A week without saved articles returns 200 with `summary: null`, `sources: []`, and a message, without saving. A valid no-relevant-updates model result can be saved as a normal overview. Other failures are logged in the terminal and return 500 with a safe error. Failed generation leaves any saved content and save times untouched; GET can still read it.

### Add or edit a source

Send JSON from the local app or a command-line client on the same computer. For example, send this body to `POST /api/sources` to add the Ollama releases repository:

```json
{"name":"Ollama Releases","sourceType":"github","location":"ollama/ollama"}
```

Use `sourceType: "feed"` with an HTTPS URL for RSS or Atom. A successful reply includes `id`, `name`, `sourceType`, `location`, and `isEnabled`. Use that ID to edit the source. For example, send `{"name":"Ollama Release Notes"}` to `PATCH /api/sources/7` to rename source 7.

Changing the location keeps the ID, clears the previous check results, and disables the source. Renaming keeps the existing enabled state and check results. Express checks the location format at this step. Live source checks come later.

An invalid request returns 400. A write from a different browser origin returns 403. A missing, removed, or preset source returns 404 when you try to edit it. A duplicate location returns 409. A request that is too large returns 413, a non-JSON request returns 415, and an unavailable database returns 503.

### Preview today's summary

Send a local POST with no body for today, or JSON such as `{"date":"2026-12-10"}` to preview a saved date. Both use the calendar day in `NEWSLETTER_TIME_ZONE`. Invalid dates return 400. The reply includes a publisher-based `heading`, a joined `summary`, and a `sources` list. Each newly generated entry has its original `title`, `url`, `source`, `coverage` label, individual `summary`, `keyPoints`, and `whyItMatters`. `keyPoints` contains up to three short article-supported facts; `whyItMatters` is one supported developer-benefit sentence or `null`. Headline-only entries have an empty list and `null`. Older saved entries may lack these fields. Cards display saved values and hide absent or empty sections; manually regenerate an older issue to add the fields.

Ollama writes one sentence about the announcement and a second about developer availability when the article gives that information. Entries marked **Headline only** have no individual summary. Articles with readable text but no concrete developer update can be skipped. If Ollama skips every readable item, the preview can say **No developer-relevant updates today**.

After generation succeeds, Express saves the complete preview in `daily_summaries` before sending HTTP 200. It uses the requested date, or today's date in `NEWSLETTER_TIME_ZONE`, chosen before generation starts. Saving again replaces that date's content and keeps its original creation time. Generation failures leave the saved result untouched; save failures return the existing general HTTP 500 response. An empty day returns its message without changing saved content. Every POST preview request still generates again; use the GET endpoint below to read a saved result.

An empty day returns HTTP 200 with `summary: null`, `sources: []`, and a message. Requests from another site return 403. Missing Ollama settings return 503 before querying MySQL. Other preview failures are logged in the server terminal and return 500 with a general message. See the [PowerShell example](../README.md#preview-todays-summary).

Daily and weekly prompts ask Ollama to write in its own words using the supplied evidence. There is no copied-word-count check, rejection, or terminal warning. Response validation still checks the expected JSON structure; this does not prove factual accuracy.

### Read a saved daily summary

In Postman, choose **GET**, enter `http://127.0.0.1:3000/api/summaries/2026-12-10`, and click **Send**. No body or Ollama credentials are needed. Use your `APP_PORT` if different. A result must already have been saved by a successful preview request.

Express validates the date and reads MySQL using `NEWSLETTER_TIME_ZONE`. It does not call Ollama, fetch articles, generate a replacement, or write to the database.

| Status | Response |
| --- | --- |
| 200 | `{ date, timeZone, content, articleCount, createdAt, updatedAt }`. `content` contains the saved heading, summary, and source cards with their links. `articleCount` is the number considered during generation, or null for older summaries. Save times are in UTC. |
| 400 | `{"error":"Use a real calendar date in YYYY-MM-DD format."}` for an invalid date. |
| 404 | `{"error":"No saved summary for that date."}` when nothing is saved for that date and configured time zone. |
| 500 | `{"error":"Unable to read the saved summary."}` if reading fails. The actual error is logged in the server terminal. |

The page calls this GET endpoint on opening without generating anything. The picker, arrows, and navbar Today action read first; a 404 then starts the existing POST preview request. A failed GET does not trigger generation. Date-strip tiles also read saved summaries first, except today's tile with the blue dot, which starts POST to refresh it. A missing summary triggers generation; repeated clicks on a saved, current day do not. There is no separate Generate/Regenerate button. After a successful POST, the page reads the saved result again for its save times. Selecting a date with no stored articles produces the existing empty-day message, without an automatic retry loop.

### Check for newly saved articles

In Postman, choose **GET** and send `http://127.0.0.1:3000/api/summaries/2026-12-10/updates`, with no body. Use your `APP_PORT` if different. This reads only MySQL: it does not fetch sources, start the 15-minute job, call Ollama, or change the saved summary.

Example response when one new article has arrived:

```json
{
  "date": "2026-12-10",
  "timeZone": "America/New_York",
  "articleCount": 2,
  "currentArticleCount": 3,
  "hasNewArticles": true,
  "updatedAt": "2026-12-10T15:00:00.000000Z"
}
```

`hasNewArticles` compares the current count with the latest saved result's input count. Equal or fewer articles returns false. Older results return `articleCount: null` and `hasNewArticles: null`; regenerate once to establish their count. Missing summaries return 404, invalid dates 400, and read failures a safe 500 with the actual error logged in the terminal.

The response includes both counts and the saved update time. The page checks about every second without overlapping requests. It shows the dot if the API reports new articles or if today's displayed version has a smaller `articleCount` than `currentArticleCount`. This detects changes to the stored baseline without reloading and keeps the warning for an older version on screen even if another tab saves a newer one. When viewing another date, it uses today's latest saved count. This detects additions, not edits to existing article text. The read-only checks update the dot; they never trigger generation.

## Planned

| Route | Behavior |
| --- | --- |
| `GET /api/newsletters/latest` | Get the latest published issue and the result of today's generation separately. |
| `GET /api/newsletters`, `GET /api/newsletters/:date` | Get the archive in pages of results, or get one issue by its date. |
| `POST /api/generation-jobs`, `GET /api/generation-jobs/:id`, `POST /api/generation-jobs/:id/retry` | Start, check, or retry a job that runs in the background. A start returns 202 (Accepted) while work continues. If a job is already running, a second start returns 409 (Conflict) and the active job ID. |
| `GET /api/sources`, `DELETE /api/sources/:id`, `POST /api/sources/:id/test` | List or remove sources, or test a source while it is disabled. |

`:date` and `:id` are placeholders for a real date or ID.
