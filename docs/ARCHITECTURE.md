# Architecture

Architecture describes how the pieces of the app work together and where each job belongs.

For the step-by-step backend function-call trees, read [Backend Flow](BACKEND_FLOW.md). That guide owns detailed execution walkthroughs; this file owns the architecture and folder responsibilities.

Global Tailwind `motion-safe:scroll-smooth` makes page anchors and existing scroll actions move smoothly. Browsers with reduced motion enabled keep immediate scrolling.

The date-navigation section meets the footer without an extra spacer. A compact status area below it is rendered only while loading or when an error needs a message and retry button.

| Component | Responsibility |
| --- | --- |
| React and Vite | React draws the summary date form and article cards. Vite runs the browser code during development and packages it for the built app. |
| Express | Express answers the browser, reads server settings, and talks to MySQL and Ollama. It listens on the loopback address `127.0.0.1`, which is reachable from the same computer. In the built app it also sends the browser files. It will run newsletter jobs in the background in a later phase. |
| MySQL | Stores source settings, articles, and successfully generated daily previews. Later it will store job progress and published issue revisions. The connection command checks access and reads the server version. |
| Remote Ollama | Runs the AI model on another computer. Express can check model availability and request a Today summary preview. |

## Follow a request

On page mount, `SummaryPreviewPage` independently calls frontend `getSavedWeeklySummary()` in `client/services/summary-service.ts`. It performs only `GET /api/summaries/weekly`. The page keeps weekly data/loading/errors separate from the daily result and passes them to `BriefingHero`. The component formats saved calendar dates in UTC so the labels do not shift on a PC in another time zone. Reading older daily issues does not reload or replace the current-week paragraph. Missing results do not trigger generation, and closing the page aborts the read. Daily blue-dot actions still affect daily summaries only; weekly automatic refresh is the next step.

`SummaryPreviewPage` renders `BriefingFooter` after the main content. The footer and unselected date controls share the off-white `surface` color (`#fafafb`), lighter than the page's grey `paper` color (`#f4f4f6`). The selected date stays blue. Tailwind stacks its description, navigation, and method sections on phones and uses three columns from 768 pixels upward. Today reuses `showToday()` and the page's busy state; Archive and the logo use existing page anchors. The footer owns no state or API calls.

`SummaryPreviewPage` renders `BriefingHeader` above the main content. The header stays at the top while scrolling, with an 85%-opaque paper background and a subtle 4-pixel backdrop blur so content shows faintly underneath. Its logo links to the page top, Today calls the page's `showToday()` function, and Archive links to `DateNavigation`. The navbar holds no API or generation logic. Its diamond rotates with Tailwind hover/focus classes; the animation is disabled when the browser requests reduced motion.

The main content begins with `BriefingHero`, which receives the selected date and saved summary. It shows the saved weekly title and paragraph under This week, with the Monday/through-date range. The left panel still shows the selected daily briefing date and daily story count. Calendar labels are formatted in UTC so a date does not shift when viewed from another time zone; Today is compared in the saved newsletter time zone when available. Older weekly saves without a title use This week in AI. The paragraph has clear loading, missing-result, and error messages instead of placeholder prose. The supplied robot image is imported from `client/assets/briefing-robot.png` and fills the existing desktop image area without stretching. Tailwind lays out one column on phones, two on tablets, and three on larger screens, with the image area hidden below 1024 pixels. This component makes no API requests.

Before listening for requests, `server/index.ts` awaits `importFeeds()` in `server/jobs/startup-import.ts`. It attempts MCP and DeepMind once, then lets Express start. Each feed has its own error handling so one failure does not stop the other.

After Express begins listening, `startFeedChecks()` schedules a check with Node's built-in `setTimeout`. It waits 15 minutes, awaits `importFeeds()`, and schedules the next timeout only when collection finishes. This keeps automatic checks sequential. Its returned stop function cancels future checks when the server emits `close`.

Startup collection and the import endpoint share `importFeedArticles()` in `server/services/article-import-service.ts`. This function fetches a feed and saves each article using the existing repository. It updates saved/skipped counts after each article so the endpoint can still report progress if a later article fails.

The preview page explains the automatic collection schedule below its date navigation. Date actions call the frontend summary service. Feed collection runs in Express, and the browser no longer has import controls or a frontend import service.

The article import route sends `POST /api/articles/import` to `importArticles()` in `server/controllers/article-controller.ts`. The controller validates the predefined feed ID, calls the existing RSS client, and passes each article to `saveArticle()`. It returns saved and skipped counts. It runs within the request and does not call Ollama.

When you open the app, `client/main.tsx` renders `SummaryPreviewPage`. Its date starts with today on the PC. A mount effect calls `loadSavedSummary()` with generation disabled, so opening or refreshing only reads MySQL through `GET /api/summaries/:date`. Cleanup cancels that initial read. The picker, arrows, and navbar Today action call `selectDate()`: read first, then generate only for a confirmed missing result. A read error never triggers generation. Date-strip tiles call `selectDateTile()` through their `onTileSelect` prop. This selects the day and loads its saved result, generating only when missing. Today's tile with a blue dot calls `generateSummary()` directly to refresh it; repeated clicks without new articles reuse the saved result. Generation uses the existing POST and rereads the saved result and its version metadata. Controls stay disabled throughout the request; generation failures keep the previous result visible with its own date. Clicking the tile again retries. There is no separate Generate/Regenerate button, frontend store, or new dependency.

`DateNavigation` owns only the strip's current local day. `getTodayDate()`, `shiftDate()`, and `getDateStrip()` live beside the component; the page reuses `getTodayDate()`. The strip contains today and the previous 13 dates, oldest first. A minute interval plus focus/visibility events refreshes the range without selecting or generating a day; cleanup removes the interval and listeners. Calendar arithmetic uses UTC to avoid daylight-saving shifts. The picker and arrows can reach older saved dates, while future dates are blocked. Below desktop widths, the date strip scrolls inside its container instead of making the page wider.

For API requests, Vite acts as a **proxy**, forwarding relative `/api` paths to Express during development. It preserves the original Host header so Express can check the browser's Origin against it. In the built app, Express handles those paths directly. Ollama credentials and requests stay in Express.

The command-line connection check in `server/check-connections.ts` uses the same environment settings as the app. It reads the MySQL version and asks Ollama for its model list with `GET /api/tags`. The Ollama client sets a time limit, retries once for temporary connection or server errors, and checks that the response has the expected structure. It rejects redirects, which are instructions to use another address, so credentials stay with the configured host.

The [manual import](../README.md#import-articles) runs `server/import-articles.ts`. It gets articles for the selected predefined feed from the RSS client, passes each one to the repository, and closes the MySQL connections when it finishes. MCP is the default.

The [Today preview](API.md#preview-todays-summary) reads articles in the newsletter's local calendar day. The controller chooses that date before generation starts. It uses saved feed text first and tries a reviewed publisher page if the body is missing. Ollama uses that text to write short summaries and can skip articles without a concrete developer update. Express joins the summary sentences, attaches saved links and coverage labels, saves the complete result in MySQL, and then returns the preview. A generation failure or empty article day does not replace a saved result.

## How newsletter generation will work

Daily card details Step 1 extends the same model response with `keyPoints` and `whyItMatters`. The daily prompt asks for three distinct article-supported facts, fewer when evidence is limited, and a concrete developer-benefit sentence or null. Zod requires those fields and limits the list to three. The service attaches them to each returned source; headline-only sources receive an empty list and null. The existing controller saves the full result through `saveDailySummary()` without another model call or database columns. Repository types keep the fields optional for old saved content. Step 2 displays saved key points and developer relevance on the frontend cards.

Weekly routes in `summary-routes.ts` are registered before `/:date`, so Express does not treat "weekly" as a date. `GET /api/summaries/weekly` calls `getSavedWeeklySummary()` in `weekly-summary-controller.ts` to read the current week's result. POST calls `generateWeeklySummary()`: validate the optional refresh flag, calculate the configured calendar day/Monday, reuse a current save unless explicitly refreshing, then read articles, call Ollama, save, and read back the completed result. Each handler imports its dependencies directly. Generation errors and missing readable text leave the previous save untouched. See [weekly API behavior and Postman requests](API.md#weekly-overview). Task 5 Step 1 adds a read-only frontend GET; automatic POST refresh remains disconnected.

Weekly overview Task 3 adds `server/repositories/weekly-summary-repository.ts`. `saveWeeklySummary()` stores one completed result per Monday and time zone; `getWeeklySummary()` reads it without Ollama. Both import the shared `db` pool directly. Task 4 connects generation and storage through the weekly Express controller. See the [weekly table](DATABASE.md#weekly-summaries-table) for fields, replacement behavior, and migration status.

The daily `summarizeTodayArticles()` flow keeps each article, readable text, and returned summary together. It prepares model input with a plain loop, validates Ollama's reply, and builds cards and paragraphs in another loop. `getSummaryText()` selects complete sentences from the existing beginning/end sections of long articles. Unavailable text stays headline-only; readable stories omitted by Ollama are skipped. Both summary prompts request original wording; the former fixed-length phrase check and warning have been removed. No separate summary lookup map is needed.

Weekly overview Task 1 adds `getWeekArticles(timeZone, date?)` in `server/services/summary-service.ts`. It finds Monday for the newsletter's current calendar date and calls `findArticlesNearDateRange()` in the article repository. SQL reads the range with one extra UTC day on each side; Node then compares each publication date in the supplied time zone. This avoids depending on MySQL time-zone tables. Results include Monday through the end of today, newest first, without undated articles. The optional date supports repeatable checks of past weeks.

Task 2 adds `summarizeWeekArticles(config, articles)` in the same service. It uses saved feed bodies first, then the existing reviewed-page reader. `getSummaryText()` keeps the existing beginning/end text selection. The weekly prompt asks for one connected paragraph of up to 100 words explaining two or three useful developer updates in everyday language. It leaves technical access details to the daily cards. The existing Ollama client sends it to `/api/chat`, and Zod checks the returned JSON. Missing readable text returns an explanation without calling Ollama; a null model summary means no developer-relevant updates. The function returns `{ title, summary, sources }`. The model must provide a nonempty title for newly generated overviews. Sources are the original links for all readable articles supplied as background, not sentence-level citations or a model-selected list. The prompt restricts claims to supplied text; response validation cannot prove every claim is factual. The weekly API is described below; the page reads saved content only; automatic browser refresh awaits Task 5 Step 2.

Successful preview generation saves the input article count with the finished result. `GET /api/summaries/:date/updates` runs `checkSummaryUpdates()` in the summary controller. It reads the saved count through the daily-summary repository and uses the existing `getTodayArticles()` function to count MySQL articles in that calendar day and newsletter time zone. This function reads the database only. Articles still arrive through the unchanged 15-minute collection job; the check starts no feed retrieval or Ollama request. A null count means an older summary needs one regeneration before comparison.

The page's separate update-check effect calls frontend `getSummaryUpdates()` on opening, about every second, on focus/visibility changes, and when its saved result changes. A `checking` flag prevents overlapping requests. The dot appears if the API reports new articles or today's displayed version has a smaller count than the current MySQL count. This handles both stored baseline changes and an older result still on screen. For other selected dates it uses today's latest saved baseline. The state `newArticlesDate` holds the date needing a warning. `DateNavigation` displays a static blue dot with a glow, outline, tooltip, and accessible warning only when that date is today. Failed checks log the error without clearing the dot or changing the summary. A successful generation reloads the saved metadata, causing an immediate recheck. Cleanup cancels obsolete checks and removes the interval/listeners. This is frequent read-only checking, not instant database notifications. No new collection job or dependency was introduced.

Daily-summary storage lives in `server/repositories/daily-summary-repository.ts`. The preview controller calls `saveDailySummary()` to write the complete result in one row per date and time zone. `GET /api/summaries/:date` calls `getSavedSummary()` in the summary controller, which validates the date and calls `getDailySummary()` with the configured newsletter time zone. It returns saved content and timestamps without Ollama or database writes. See [the table details](DATABASE.md#daily-summaries-table).

1. Collect recent articles and save progress along the way. These saved points are **checkpoints** that help a retry avoid repeating finished work.
2. Filter out irrelevant articles and group overlapping coverage into one story. This is **deduplication**.
3. Send the selected evidence from Express to Ollama with `POST /api/chat`. Check that the summary cites supplied sources and uses the labels in the [newsletter requirements](REQUIREMENTS.md#first-usable-version).
4. Publish the complete issue in one **transaction**, a group of database writes that succeeds or fails together. This is **atomic publication**. If a write fails, such as saving a citation, the previous issue stays available.

The job will run in Express and save its progress in MySQL. It can call backend services directly. Keep the instructions sent to the model in separate prompt files. A **job lease** is a time-limited claim on the work. It prevents overlapping work and keeps an interrupted job from publishing after another worker takes over. A future scheduler can start the same job automatically.

## Folder Structure

`IntelligenceStream` receives the saved story list from the page and owns a local page number. It uses `slice()` to select at most four stories for `SummaryCard`, keeping the heading's count equal to the full list length. Previous/Next changes browser state only, then scrolls to the section with room for the sticky navbar. Controls are hidden for four or fewer stories; boundary buttons are disabled. Phones use one column and screens at least 768 pixels wide use two.

The page gives the stream a React `key` made from the selected date and saved update time. A changed key gives the component a fresh identity, resetting its page number to 1 without an extra effect. The old duplicate article list and preview heading/date/save-time block were removed. Empty-result explanations appear in Intelligence Stream; request errors remain below the date navigation. Save timestamps remain in the API and are used to reset pagination after an update. `SummaryStory` in the existing frontend service names the unchanged story fields for both components; it does not change API requests or replies.

`SummaryCard` displays real saved titles, summaries, publishers, coverage labels, and original links. Missing titles or summaries use Lorem ipsum, with missing summaries visibly labeled. The card renders saved key points as bullets and a saved why-it-matters sentence beneath them. Missing or empty fields hide those sections, so older and headline-only entries do not show filler text there. Only the category remains a placeholder. An empty saved list shows a message instead of fabricated cards.

When generation confirms there are no saved articles for a selected day, the page clears the previous result from its display and passes the empty-day explanation to the stream. The message appears where the cards normally go, without being repeated under the controls. Previous saved days remain readable from MySQL. Actual generation failures still preserve the previous displayed result and show an error.

The opening grid is centered at eleven-twelfths of its available width, capped at 1280 pixels, to leave visible outer margins on both sides. Its internal responsive columns remain defined in `briefing-hero.tsx`.

The visual foundation lives in `client/styles/global.css`. Tailwind's `@theme` defines shared paper, ink, muted, border, and blue-accent colors, plus system fonts. Headings use Arial/Helvetica; body text uses Consolas with a monospace fallback. The `bg-briefing-grid` utility draws the subtle grid with two CSS line patterns. The preview page applies these through ordinary Tailwind classes and responsive spacing. No downloaded fonts or extra styling libraries were added. The opening image is a local project asset. See Tailwind's [theme variables](https://tailwindcss.com/docs/theme) and [custom utilities](https://tailwindcss.com/docs/adding-custom-styles) for the underlying syntax.

The preview controller validates an optional JSON date through `server/schemas/summary-schema.ts`. The service filters saved publication times by that calendar day in the configured time zone. It sends the publisher, title, and up to 12,000 characters of article text to Ollama, keeping room for availability details near the end.

These folders exist in the current project. Add new folders when code needs them. Keep small helpers, types, and fixed values near the code that uses them until several files need to share them.

### Browser and server

| Folder | What it does |
| --- | --- |
| `client/` | Holds the React app. `main.tsx` starts React and loads the shared CSS. |
| `client/assets/` | Stores bundled images, including the supplied robot picture used by the opening section. |
| `client/components/` | Holds focused UI pieces: `briefing-header.tsx` for navigation, `briefing-footer.tsx` for the footer, `briefing-hero.tsx` for the opening, `intelligence-stream.tsx` for pagination, `summary-card.tsx` for each story, and `date-navigation.tsx` for date controls. They receive data or actions from their parent. |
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
| `server/jobs/` | Holds work started outside an HTTP request. Feed collection runs at startup and repeats with a 15-minute wait between completed checks. |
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
| `.vscode/` | Holds project editor settings. Its CSS custom-data file recognizes the Tailwind directives used in `global.css` without disabling other CSS warnings. |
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
