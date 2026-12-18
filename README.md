# AI Daily Brief

A local web app for short AI news briefs aimed at software developers. The browser reads saved daily summaries and can manually generate replacements from saved articles. The API also supports source editing and summary requests through Postman.

## Run on Windows

Use Node 22.13 or newer in the 22 release line, or Node 24 or newer. Open PowerShell in the project folder and run:

```powershell
npm.cmd ci
npm.cmd run dev
```

`npm.cmd ci` installs the package versions recorded in `package-lock.json`. `npm.cmd run dev` starts both React and Express. Open [the local app](http://127.0.0.1:5173). The date starts with today on your PC. Opening the page only reads a saved summary. Clicking a day tile loads its saved summary. It generates only when nothing is saved, or regenerates today when its blue dot indicates new articles. Clicking again after a failure retries the needed generation. The date picker, arrows, and navbar Today action read saved summaries first and generate only if nothing is saved. The page shows summary cards plus loading, error, and empty-day messages. Press Ctrl+C to stop both.

For real summaries, configure MySQL and Ollama below and import articles first. To try the saved December 10 announcements, enter `12/10/2026` in the date field.

The sticky navbar's **Today** action selects today, generating only if its saved result is missing. **Archive** jumps to the date controls, and the logo returns to the top.

The date controls include a picker, previous/next day arrows, and a strip showing today plus the previous 13 days. The selected day is blue. Future dates are blocked, but the picker and arrows can open older days beyond the strip. On a new local day the strip advances within a minute, or when you return to the tab, without changing your selected reading date. Mobile users can scroll the strip sideways. Generation uses articles already stored for the selected day; if there are none, the page says so.

Intelligence Stream shows at most four summary cards per page. Previous/Next switches between already loaded stories without another API request or Ollama call. Changing the date or loading a newer saved result starts at page 1. Categories, key points, and relevance text remain labeled Lorem ipsum placeholders until that content is added.

To try the built version, run `npm.cmd run build`, then `npm.cmd start`, and open [port 3000](http://127.0.0.1:3000). In this mode, Express also serves the browser files.

## Connect MySQL and Ollama

If you haven't created `.env` yet, copy `.env.example` to `.env` and fill in your own settings. These are **environment variables**, which let you configure the app without changing the code. Git ignores `.env`. Keep real credentials in that file or in your shell environment.

| Setting | What to enter |
| --- | --- |
| `MYSQL_HOST`, `MYSQL_PORT` | Your local MySQL address. Defaults to `127.0.0.1:3306`. |
| `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD` | An existing database and a dedicated MySQL account that can access it. The example uses `ai_daily_brief` as the database name. |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | The address of the Ollama API on your other computer and the model name it serves. Include the model's tag, such as `:latest`, when needed. |
| `OLLAMA_AUTH_TOKEN`, `OLLAMA_AUTH_HEADER` | Set the token only if the remote API requires it. Express sends it as an `Authorization: Bearer` credential by default. If a gateway in front of Ollama expects a different header, such as `X-API-Key`, enter that header name. |
| `APP_PORT`, `NEWSLETTER_TIME_ZONE`, `OLLAMA_TIMEOUT_MS` | Optional settings for the Express port, the calendar time zone, and how many milliseconds each Ollama request may take. See the defaults in `.env.example`. |

Run `npm.cmd run check:connections` after saving. For MySQL, it signs in and reads the server version. For Ollama, it asks for the list of models and looks for yours. A service with no settings is reported as **skipped**. You can still open the app while these checks are pending.

## Import articles

Express checks MCP and DeepMind once at startup and prints saved/skipped counts in its terminal. It finishes these checks before accepting API requests. A failed feed is logged and the other feed is still attempted. Without a configured MySQL user, collection is skipped and Express still starts.

After the startup messages finish, opening the page reads today's saved summary; it does not generate one automatically. While Express runs, it waits 15 minutes, checks both feeds, and repeats. Each wait starts after the previous check finishes, so automatic checks do not overlap. New imports do not refresh an already displayed summary. Periodic checks stop when Express stops.

With Express running, you can also import through its API:

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/api/articles/import -ContentType 'application/json' -Body '{"feedId":"mcp"}'
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/api/articles/import -ContentType 'application/json' -Body '{"feedId":"deepmind"}'
```

The browser explains the automatic collection schedule. Click a day tile to read its saved summary, generate a missing one, or regenerate today when its blue dot shows new articles. Use the picker or arrows to browse saved summaries.

Use your `APP_PORT` if it differs from 3000. The API reports articles saved and duplicates skipped. See the [import API](docs/API.md#import-feed-articles).

In MySQL Workbench, select the database named by `MYSQL_DATABASE` in your local `.env`. Run [migration 002](db/migrations/002_create_articles.sql) if you haven't created the articles table. Then run [migration 003](db/migrations/003_add_article_body.sql) once to add a place for feed article text.

Run [migration 004](db/migrations/004_create_daily_summaries.sql) once to add saved daily summaries. Successful preview requests save their result before displaying it. Both the page and [Postman](docs/API.md#read-a-saved-daily-summary) can read saved results without generating again. Do not rerun migrations whose tables or columns already exist.

Run [migration 005](db/migrations/005_add_summary_article_count.sql) once to track how many articles each generation considered. Older summaries keep their content and get an unknown count until regenerated. The [read-only update check](docs/API.md#check-for-newly-saved-articles) compares this with articles saved by the existing collection job.

A small glowing blue dot on today's date tile means new articles are available for that summary. Checks run on opening, about every second, when returning to the tab, and after loading a different saved result. Checks do not overlap. They only read MySQL; the existing 15-minute job still collects feeds. Click today's tile to regenerate. The check considers both the stored summary and the version on screen. The dot clears when the summary is up to date, remains after a failed check or regeneration, and stays hidden for unknown counts until one regeneration establishes a baseline. This is a frequent check, not an instant notification from MySQL.

From the project folder, run the command you want:

```powershell
npm.cmd run import:articles
npm.cmd run import:articles -- deepmind
```

The first command imports MCP, the default feed. The second imports Google DeepMind. Both print how many articles were saved or skipped as duplicates. Reimporting fills in any missing body the feed provides and still counts that article as a duplicate.

## Preview today's summary

After importing articles, start Express with `npm.cmd run dev:api`. In another PowerShell window, run:

```powershell
$preview = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/api/summaries/preview
if ($preview.summary) { $preview.summary } else { $preview.message }
```

To preview saved articles from a particular date, send an optional JSON body:

```powershell
$preview = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/api/summaries/preview -ContentType 'application/json' -Body '{"date":"2026-12-10"}'
if ($preview.summary) { $preview.summary } else { $preview.message }
```

If you changed `APP_PORT`, use that port in the command. Generation uses saved articles published on the requested date in `NEWSLETTER_TIME_ZONE`, saves the finished daily result, and returns the summary and original links. It does not create a publication revision history. See the [preview API](docs/API.md#preview-todays-summary) for response details.

## Run tests

Run the default test suite without MySQL:

```powershell
npm.cmd test
```

See the [testing guide](docs/TESTING.md) to run one test or endpoint, include MySQL, or look up what a test checks.

See the [folder structure](docs/ARCHITECTURE.md#folder-structure) to find code, the [project glossary](docs/glossary.md) for unfamiliar terms, [phase status and verification](docs/TASKS.md) for progress, and [project conventions](AGENTS.md) for working with the code.
