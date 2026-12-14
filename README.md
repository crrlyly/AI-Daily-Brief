# AI Daily Brief

A local web app for short AI news briefs aimed at software developers. The browser can generate real summary previews from saved articles. The API also supports source editing and summary previews through PowerShell.

## Run on Windows

Use Node 22.13 or newer in the 22 release line, or Node 24 or newer. Open PowerShell in the project folder and run:

```powershell
npm.cmd ci
npm.cmd run dev
```

`npm.cmd ci` installs the package versions recorded in `package-lock.json`. `npm.cmd run dev` starts both React and Express. Open [the local app](http://127.0.0.1:5173). The page loads today automatically in the configured newsletter time zone. Choose a date and click **Generate preview** to request another day. The page shows loading, error, and empty-day messages. Press Ctrl+C to stop both.

For real summaries, configure MySQL and Ollama below and import articles first. To try the saved December 10 announcements, enter `12/10/2026` in the date field.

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

In MySQL Workbench, select the database named by `MYSQL_DATABASE` in your local `.env`. Run [migration 002](db/migrations/002_create_articles.sql) if you haven't created the articles table. Then run [migration 003](db/migrations/003_add_article_body.sql) once to add a place for feed article text.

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

If you changed `APP_PORT`, use that port in the command. The preview uses saved articles published today in `NEWSLETTER_TIME_ZONE` and returns the summary and original links. It does not save or publish a newsletter. See the [preview API](docs/API.md#preview-todays-summary) for response details.

## Run tests

Run the default test suite without MySQL:

```powershell
npm.cmd test
```

See the [testing guide](docs/TESTING.md) to run one test or endpoint, include MySQL, or look up what a test checks.

See the [folder structure](docs/ARCHITECTURE.md#folder-structure) to find code, the [project glossary](docs/glossary.md) for unfamiliar terms, [phase status and verification](docs/TASKS.md) for progress, and [project conventions](AGENTS.md) for working with the code.
