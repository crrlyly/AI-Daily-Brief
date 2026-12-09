# Architecture

Architecture describes how the pieces of the app work together and where each job belongs.

| Component | Responsibility |
| --- | --- |
| React and Vite | React draws the current connection screen and will draw Today, Archive, and Sources. Vite runs the browser code during development and packages it for the built app. React uses paths such as `/api/health` without spelling out a host or port. |
| Express | Express answers the browser, reads server settings, and talks to MySQL and Ollama. During Phase 1 it listens on the loopback address `127.0.0.1`, which is reachable from the same computer. In the built app it also sends the browser files. It will run newsletter jobs in the background in a later phase. |
| MySQL | Will store sources, articles, job progress, summaries, and published issues. Phase 1 has a command to check access and read the server version. |
| Remote Ollama | Runs the AI model on another computer. Phase 1 can check whether the configured model is available. Later, Express will ask it to summarize supplied evidence and validate the response before publishing. |

## Follow a request

For a standalone feed check, `rss-client.ts` asks `safe-http-client.ts` to download from a checked public HTTPS address. The RSS client then validates the XML. A later task will connect the source service to this check. See [feed safeguards](SOURCES.md#fetching-safely).

When you open the app, the connection screen asks for `/api/health`. In development, Vite acts as a **proxy** and forwards that request to Express. In the built app, Express handles it directly. Both setups let React use the same path.

The command-line connection check uses the same validated server settings as the app. When the backend client asks Ollama for its model list, it sets a time limit and retries once for temporary connection or server errors. It checks that the response has the expected structure. It rejects redirects, which are instructions to use another address, so credentials stay with the configured host.

## How newsletter generation will work

1. Collect recent articles and save progress along the way. These saved points are **checkpoints** that help a retry avoid repeating finished work.
2. Filter out irrelevant articles and group overlapping coverage into one story. This is **deduplication**.
3. Ask Ollama to summarize the available evidence. Check that the summary cites supplied sources and label where its details came from, such as article text, release notes, a feed excerpt, or a headline.
4. Publish the complete issue in one **transaction**, a group of database writes that succeeds or fails together. This is **atomic publication**. If saving any part fails, the previous issue stays available.

The job will run in Express and save its progress in MySQL. A **job lease** is a time-limited claim on the work. It prevents overlapping work and keeps an interrupted job from publishing after another worker takes over. A future scheduler can start the same job automatically.

## Folder map

Create folders when they have files to hold. Keep small helpers, types, and fixed values near the code that uses them. Move them into shared folders as more files need them.

| Under `client/` | Contents |
| --- | --- |
| `assets/`, `styles/` | Images and other fixed files, shared CSS, and named design values such as colors |
| `components/`, `pages/`, `layouts/` | Reusable pieces of the interface, full screens, and frames shared by several screens |
| `services/` | Requests to the Express API and response handling |
| `stores/`, `context/`, `hooks/` | State shared across the app, values shared within part of the React component tree, and reusable React behavior |
| `helpers/`, `types/`, `constants/` | Shared functions that produce a result without changing outside state, TypeScript types, and fixed values |

| Under `server/` | Contents |
| --- | --- |
| `config/`, `schemas/` | Startup settings and shared rules for checking data |
| `routes/`, `controllers/`, `middleware/` | Routes match a URL and HTTP method. Controllers read requests and send replies. Middleware runs shared code across routes, such as common request checks. |
| `services/`, `repositories/`, `clients/` | Services apply the app's rules. Repositories contain the app's database queries. Clients talk to outside services such as Ollama. |
| `jobs/`, `prompts/` | Code that starts background work and reusable instructions sent to the large language model (LLM) |
| `helpers/`, `types/`, `constants/` | Shared functions that produce a result without changing outside state, TypeScript types, and fixed values |

Put numbered SQL migrations under `db/migrations/` when work on the database tables begins. Keep tests in `tests/`. As the suite grows, use `unit/` for individual pieces, `integration/` for pieces working together, and `e2e/` for complete flows.

A typical request goes from a React page through a frontend service, then to an Express route and controller. A backend service applies the rules and can call a repository or an external client. Background jobs can call that backend service directly. The files that start the app link these pieces together. Database and external API code work without needing the original HTTP request.

## Phase 1 layout today

- `client/main.tsx` starts React and loads `client/styles/global.css`. `client/pages/connection-page.tsx` displays the connection status and owns that screen's state. It calls `client/services/health-service.ts` to check Express.
- `server/index.ts` starts Express and `server/app.ts` sets up the app. `server/routes/health-routes.ts` names the health route and `server/controllers/health-controller.ts` sends the reply. `server/config/env.ts` checks environment settings.
- `server/clients/ollama-client.ts` handles calls to remote Ollama. `server/check-connections.ts` runs the command-line diagnostics, including a single read-only query for the MySQL version.
- `tests/phase-one.test.ts` checks the API response, settings validation, and Ollama connection behavior. App repositories, migrations, jobs, and prompts are future work.
