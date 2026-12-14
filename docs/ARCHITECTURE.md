# Architecture

Architecture describes how the pieces of the app work together and where each job belongs.

| Component | Responsibility |
| --- | --- |
| React and Vite | React draws the summary date form and article cards. Vite runs the browser code during development and packages it for the built app. |
| Express | Express answers the browser, reads server settings, and talks to MySQL and Ollama. It listens on the loopback address `127.0.0.1`, which is reachable from the same computer. In the built app it also sends the browser files. It will run newsletter jobs in the background in a later phase. |
| MySQL | Stores source settings. Migration 002 adds article storage. Later it will store job progress, summaries, and published issues. The connection command checks access and reads the server version. |
| Remote Ollama | Runs the AI model on another computer. Express can check model availability and request a Today summary preview. |

## Follow a request

When you open the app, `client/main.tsx` renders `SummaryPreviewPage`. A mount effect loads today automatically and cancels its request when cleaned up. Submitting its date form calls `generateSummaryPreview()` in `client/services/summary-service.ts`, which sends a relative `POST /api/summaries/preview` request. The page displays each entry in `sources` with its own summary, coverage label, publisher, and link. Local React state holds the date, preview, loading flag, and error. A failure keeps the previous preview visible.

For API requests, Vite acts as a **proxy**, forwarding relative `/api` paths to Express during development. It preserves the original Host header so Express can check the browser's Origin against it. In the built app, Express handles those paths directly. Ollama credentials and requests stay in Express.

The command-line connection check in `server/check-connections.ts` uses the same environment settings as the app. It reads the MySQL version and asks Ollama for its model list with `GET /api/tags`. The Ollama client sets a time limit, retries once for temporary connection or server errors, and checks that the response has the expected structure. It rejects redirects, which are instructions to use another address, so credentials stay with the configured host.

The [manual import](../README.md#import-articles) runs `server/import-articles.ts`. It gets articles for the selected predefined feed from the RSS client, passes each one to the repository, and closes the MySQL connections when it finishes. MCP is the default.

The [Today preview](API.md#preview-todays-summary) reads articles in the newsletter's local calendar day. It uses saved feed text first and tries a reviewed publisher page if the body is missing. Ollama uses that text to write short summaries and can skip articles without a concrete developer update. Express joins the summary sentences, attaches saved links and coverage labels, and returns the preview without writing to MySQL.

## How newsletter generation will work

1. Collect recent articles and save progress along the way. These saved points are **checkpoints** that help a retry avoid repeating finished work.
2. Filter out irrelevant articles and group overlapping coverage into one story. This is **deduplication**.
3. Send the selected evidence from Express to Ollama with `POST /api/chat`. Check that the summary cites supplied sources and uses the labels in the [newsletter requirements](REQUIREMENTS.md#first-usable-version).
4. Publish the complete issue in one **transaction**, a group of database writes that succeeds or fails together. This is **atomic publication**. If a write fails, such as saving a citation, the previous issue stays available.

The job will run in Express and save its progress in MySQL. It can call backend services directly. Keep the instructions sent to the model in separate prompt files. A **job lease** is a time-limited claim on the work. It prevents overlapping work and keeps an interrupted job from publishing after another worker takes over. A future scheduler can start the same job automatically.

## Folder Structure

The preview controller validates an optional JSON date through `server/schemas/summary-schema.ts`. The service filters saved publication times by that calendar day in the configured time zone. It sends the publisher, title, and up to 12,000 characters of article text to Ollama, keeping room for availability details near the end.

These folders exist in the current project. Add new folders when code needs them. Keep small helpers, types, and fixed values near the code that uses them until several files need to share them.

### Browser and server

| Folder | What it does |
| --- | --- |
| `client/` | Holds the React app. `main.tsx` starts React and loads the shared CSS. |
| `client/pages/` | Holds full screens. The summary preview page owns the date form, request status, and article cards. |
| `client/services/` | Sends requests to Express. The health service checks whether the server can answer. |
| `client/styles/` | Holds CSS shared by the browser app. |
| `server/` | `index.ts` starts Express and `app.ts` wires up routes and built browser files. `tsconfig.json` controls how TypeScript checks server files. |
| `server/config/` | Validates environment settings and sets up MySQL. |
| `server/routes/` | Matches an HTTP method and URL to a handler. |
| `server/middleware/` | Runs shared request checks and turns errors into HTTP replies. |
| `server/controllers/` | Reads a request, calls the relevant function, and sends a reply. |
| `server/schemas/` | Holds Zod rules that check incoming values. |
| `server/services/` | Applies the app's rules, such as clearing old check results when a source URL changes. |
| `server/repositories/` | Holds SQL queries that read and write MySQL. |
| `server/clients/` | Talks to outside services. `rss-client.ts` downloads a predefined feed and turns its XML into article objects. |
| `server/helpers/` | Holds small shared functions, such as turning article HTML into readable text. |
| `server/prompts/` | Holds instructions the server sends to a model, such as how to write a Today summary. |

### Database, tests, and docs

| Folder | What it does |
| --- | --- |
| `db/` and `db/migrations/` | Hold numbered SQL files that create or change tables. The first migration creates `sources`. |
| `tests/` | Holds automated tests, including the settings and Ollama checks in `phase-one.test.ts`. API tests use one file per endpoint. |
| `tests/health/` | Checks the health endpoint. |
| `tests/sources/` | Checks adding and editing sources, including checks against a separate MySQL database. |
| `tests/helpers/` | Holds shared test setup and cleanup, such as starting Express and preparing sample MySQL rows. |
| `docs/` | Explains the app's requirements, design, decisions, tests, and progress. |
| `.agents/`, `.agents/skills/`, and `.agents/skills/project-folder-guide/` | Hold project-specific agent instructions, including the skill that maintains this folder map. |

See the [testing guide](TESTING.md) for what each test checks and how to run it.

### Folders managed by tools

| Folder | What it does |
| --- | --- |
| `node_modules/` | Holds packages installed by npm. |
| `dist/` | Holds built browser and server files. |
| `.git/` | Holds Git's repository records and history. |
| `.playwright-mcp/` | Holds output from local browser checks. |

## How source requests reach MySQL

`server/routes/source-routes.ts` imports the `create` and `update` controller functions by name. The controller checks the incoming request and calls the source service. The service applies the source rules, and the repository runs the SQL. If a source request fails, `server/middleware/source-error-handler.ts` sends the error reply shared by both routes.

Repositories import the shared `db` pool from `server/config/database.ts`. The pool reads the existing `MYSQL_*` settings through `readConfig()` and opens connections when a query runs. Importing a route and using the health endpoint works without a MySQL connection. Source writes return 503 if MySQL is unavailable. Source edits use a transaction within `editSource()` so reading and updating the source stay together.
