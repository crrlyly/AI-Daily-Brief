# Architecture

Architecture describes how the pieces of the app work together and where each job belongs.

| Component | Responsibility |
| --- | --- |
| React and Vite | React draws the current connection screen and will draw Today, Archive, and Sources. Vite runs the browser code during development and packages it for the built app. React uses paths such as `/api/health` without spelling out a host or port. |
| Express | Express answers the browser, reads server settings, and talks to MySQL and Ollama. It listens on the loopback address `127.0.0.1`, which is reachable from the same computer. In the built app it also sends the browser files. It will run newsletter jobs in the background in a later phase. |
| MySQL | Stores source settings. It will also store articles, job progress, summaries, and published issues. The connection command checks access and reads the server version. |
| Remote Ollama | Runs the AI model on another computer. Phase 1 can check whether the configured model is available. Later, Express will ask it to summarize supplied evidence and validate the response before publishing. |

## Follow a request

When you open the app, the connection screen calls the frontend health service, which asks for `/api/health`. In development, Vite acts as a **proxy** and forwards that request to Express. In the built app, Express handles it directly. Both setups let React use the same path. On the server, `health-routes.ts` sends the request to `health-controller.ts`, which replies.

The command-line connection check in `server/check-connections.ts` uses the same validated settings as the app. It reads the MySQL version and asks Ollama for its model list with `GET /api/tags`. The Ollama client sets a time limit, retries once for temporary connection or server errors, and checks that the response has the expected structure. It rejects redirects, which are instructions to use another address, so credentials stay with the configured host.

## How newsletter generation will work

1. Collect recent articles and save progress along the way. These saved points are **checkpoints** that help a retry avoid repeating finished work.
2. Filter out irrelevant articles and group overlapping coverage into one story. This is **deduplication**.
3. Send the selected evidence from Express to Ollama with `POST /api/chat`. Check that the summary cites supplied sources and uses the labels in the [newsletter requirements](REQUIREMENTS.md#first-usable-version).
4. Publish the complete issue in one **transaction**, a group of database writes that succeeds or fails together. This is **atomic publication**. If a write fails, such as saving a citation, the previous issue stays available.

The job will run in Express and save its progress in MySQL. It can call backend services directly. Keep the instructions sent to the model in separate prompt files. A **job lease** is a time-limited claim on the work. It prevents overlapping work and keeps an interrupted job from publishing after another worker takes over. A future scheduler can start the same job automatically.

## Folder Structure

These folders exist in the current project. Add new folders when code needs them. Keep small helpers, types, and fixed values near the code that uses them until several files need to share them.

### Browser and server

| Folder | What it does |
| --- | --- |
| `client/` | Holds the React app. `main.tsx` starts React and loads the shared CSS. |
| `client/pages/` | Holds full screens. The connection page manages and displays its own status. |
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
| `server/clients/` | Talks to outside services. `rss-client.ts` checks the feed, while `safe-http-client.ts` handles the secure download. The source service will later call the RSS client and use the repository to save the result. |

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

`server/index.ts` sets up one MySQL connection pool at startup when a database user is configured. A pool is a group of connections the app can reuse. Source code gets that pool from `server/config/database.ts` as needed. The health route can answer without MySQL. A valid source write returns HTTP 503 if the database is unavailable.
