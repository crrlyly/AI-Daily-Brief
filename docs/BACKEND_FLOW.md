# How the backend works

Read each tree from top to bottom. The real function names stay in the tree so you can find them in the code. The words beside them explain their jobs.

Think of **MySQL as the app's notebook**: it remembers articles and finished summaries. **Ollama reads the articles and writes shorter versions.** **Express takes requests from the website and sends answers back.**

Start with [server/index.ts](../server/index.ts). It starts the app and sets up what to do later when someone sends a request or a timer finishes.

For folders, see [Architecture](ARCHITECTURE.md#folder-structure). For Postman requests, see [API](API.md). For what MySQL remembers, see [Database](DATABASE.md). Work that is not built yet belongs in [Tasks](TASKS.md).

## 1. Start the app and collect stories

A feed is a website's list of stories. Our app checks two: MCP and DeepMind.

```text
server/index.ts                           ← Start here
├── readConfig()                           [config/env.ts]
│   └── Read the app's settings, such as which database and AI to use
├── importFeeds()                          [jobs/startup-import.ts]
│   ├── No database username? → Skip collecting stories
│   └── Check MCP, then DeepMind:
│       └── importFeedArticles()           [services/article-import-service.ts]
│           ├── fetchRssArticles()         [clients/rss-client.ts]
│           │   ├── Ask the chosen website for its story list
│           │   ├── Stop if it takes too long or sends too much text
│           │   └── parseRssArticles()
│           │       ├── rss-parser → Read the list's XML format
│           │       └── articleText()      [helpers/article-text.ts]
│           │           └── Remove webpage tags so the story is plain text
│           └── For each story:
│               └── saveArticle()          [repositories/article-repository.ts]
│                   ├── Make a small label from the story's link
│                   ├── New link? → Save the story in MySQL
│                   └── Already saved? → Do not save another copy
│                       └── If its text was missing, fill it in when supplied
├── createApp()                            [app.ts]
│   └── Set up where website requests should go
└── listen() → Start accepting requests
    └── startFeedChecks()                  [jobs/startup-import.ts]
        ├── Set a timer for 15 minutes
        └── When the timer finishes, run checkFeeds():
            ├── await importFeeds() → Check the two websites again
            └── When finished, set the next 15-minute timer
```

If one website fails, try the other one anyway. Stop future timer checks when the server closes.

This part only collects stories. It does not ask Ollama to write summaries. It uses MCP and DeepMind from the code; adding a custom source record does not add it to this job yet.

## 2. Make summaries for one day

The website or Postman sends `POST /api/summaries/preview`. POST means "please do this job." This request currently makes summaries again every time it is sent with valid input.

JSON is text with named parts, such as `{"date":"2026-12-17"}`. Express reads that text so the controller can use the date.

The numbers beside errors are short labels: 400 means bad request details, 404 means nothing was found, and 503 means a needed part is not ready or available.

```text
summaryRoutes                            [routes/summary-routes.ts]
├── requireLocalPreview() → Check that the request is allowed
├── json() → Read the details sent with the request
└── previewToday()                        [controllers/summary-controller.ts]
    ├── previewSummarySchema.safeParse()   [schemas/summary-schema.ts]
    │   └── Bad date? → Send a 400 error and stop
    ├── readConfig() → Read the settings
    │   └── AI not set up? → Send a 503 error and stop
    ├── Choose the requested day, or today using the app's time zone
    ├── getTodayArticles()                [services/summary-service.ts]
    │   ├── findArticlesNearDate()        [repositories/article-repository.ts]
    │   │   └── Ask MySQL for stories from around that date
    │   └── Keep only the stories published on the chosen day
    ├── No stories? → Say so; do not call the AI or save a summary
    ├── summarizeTodayArticles()          [services/summary-service.ts]
    │   ├── Get text for each story; several reads can happen at once:
    │   │   ├── Already have the story text? → Use it
    │   │   ├── Missing text? → fetchArticleBody() [clients/article-page-client.ts]
    │   │   │   └── Read an allowed Google page; articleText() cleans its text
    │   │   └── getSummaryText() → Choose full sentences for the AI to read
    │   ├── Gather the stories that have readable text
    │   ├── todaySummaryPrompt            [prompts/summary-prompt.ts]
    │   │   └── Instructions telling the AI how to write
    │   ├── Have text to send?
    │   │   ├── requestSummary()          [clients/ollama-client.ts]
    │   │   │   └── Ask remote Ollama to write, using POST /api/chat
    │   │   ├── modelItems.parse() → Use Zod to check the answer's parts
    │   │   └── Match each answer back to its story
    │   └── Put the results together:
    │       ├── AI left out a readable story? → Leave that story out
    │       ├── No story text? → Show its headline/link without guessing details
    │       └── Has a summary? → Include its key points, why it matters, and link
    ├── saveDailySummary()                [repositories/daily-summary-repository.ts]
    │   └── Save the finished answer and how many stories were considered
    └── Send the answer back to the website or Postman
```

`getSummaryText(body)` keeps the beginning and end of long stories, using whole sentences. It chooses what the AI will read; it does not write the summary.

Zod checks that the AI answer has the expected parts and types. It cannot prove the facts are true. The prompt tells the AI to use the supplied text and write in its own words.

If the AI fails before saving, keep the previous saved summary. Write the error in the server terminal and send the user a short error message.

### Walk through one example

Send `{"date":"2026-12-17"}` to the daily POST request.

1. `previewToday()` checks that December 17 is a real date.
2. `getTodayArticles()` finds the saved stories from that day in the app's time zone.
3. `summarizeTodayArticles()` asks Ollama to read the available text and write shorter versions.
4. Each summarized story gets `summary`, `keyPoints`, `whyItMatters`, and its original link.
5. `saveDailySummary()` puts the finished answer in MySQL for that day and time zone.
6. Express sends the answer back. The website can show the cards.

## 3. Read saved daily summaries and check for new stories

GET means "please show me something." These requests read MySQL without downloading stories or asking Ollama to write.

```text
GET /api/summaries/:date
└── getSavedSummary()                     [controllers/summary-controller.ts]
    ├── savedSummaryDateSchema → Check the date
    ├── getDailySummary()                 [repositories/daily-summary-repository.ts]
    │   └── Read the saved answer, story count, and save times from MySQL
    ├── Nothing saved? → Send a 404 "not found" answer
    └── Send the saved answer back

GET /api/summaries/:date/updates
└── checkSummaryUpdates()                 [controllers/summary-controller.ts]
    ├── Check the date
    ├── getDailySummary() → How many stories did the saved summary consider?
    ├── Nothing saved? → Send a 404 answer
    ├── getTodayArticles() → How many stories are saved for that day now?
    └── Compare the two numbers → Send hasNewArticles
        └── Old summary has no count? → Say the answer is unknown
```

The website uses this answer to show the blue dot. Count all stories the AI was asked to consider, including any it skipped. Counting the cards on screen would give the wrong answer.

## 4. Make or read the week's overview

A week starts on Monday. These requests are listed before `/:date` in the route file so the app does not try to read the word `weekly` as a date.

```text
GET /api/summaries/weekly
└── getSavedWeeklySummary()               [controllers/weekly-summary-controller.ts]
    ├── readConfig() → Read the settings
    ├── getCurrentWeek() → Find today and Monday in the app's time zone
    ├── getWeeklySummary()               [repositories/weekly-summary-repository.ts]
    ├── Nothing saved? → Send a 404 answer
    └── Send the saved overview back; do not call the AI or save anything

POST /api/summaries/weekly
├── requireLocalPreview() and json()       [routes/summary-routes.ts]
│   └── Check the request and read its details
└── generateWeeklySummary()               [controllers/weekly-summary-controller.ts]
    ├── weeklySummarySchema → Is refresh true, false, or left out?
    ├── readConfig() and getCurrentWeek() → Read settings and find the dates
    ├── getWeeklySummary() → Look for this week's saved overview
    ├── Already saved through today, and no refresh requested?
    │   └── Send the saved overview back; no AI work needed
    └── Need a new overview?
        ├── AI not set up? → Send a 503 error and stop
        ├── getWeekArticles()             [services/summary-service.ts]
        │   ├── Find Monday
        │   ├── findArticlesNearDateRange() [repositories/article-repository.ts]
        │   │   └── Ask MySQL for stories from around that part of the week
        │   └── Keep Monday through today; leave out stories with no date
        ├── No stories? → Say so; do not save a new overview
        ├── summarizeWeekArticles()       [services/summary-service.ts]
        │   ├── For each story: use its saved text or fetchArticleBody()
        │   ├── getSummaryText() → Choose sentences for the AI
        │   ├── No readable text? → Say so
        │   ├── weeklySummaryPrompt → Instructions for the title and paragraph
        │   ├── requestSummary() → Ask Ollama using /api/chat
        │   └── Check the answer and keep the original story links with it
        ├── No readable text? → Send a 503 error; keep the old saved overview
        ├── saveWeeklySummary()           [repositories/weekly-summary-repository.ts]
        │   └── Save the finished overview in MySQL
        ├── getWeeklySummary() → Read back what was saved
        └── Send it to the website or Postman
```

The AI can also answer that there were no useful developer updates. That is a normal result and can be saved. If making the overview fails, keep the old one.

The links show which readable stories were supplied to the AI. They do not prove which story supports each sentence.

## 5. Other requests

```text
GET /api/health                           [routes/health-routes.ts]
└── getHealth()                           [controllers/health-controller.ts]
    └── Say { status: "ok" }; this only checks that Express can answer

POST /api/articles/import                 [routes/article-routes.ts]
├── json() → Read the request details
└── importArticles()                      [controllers/article-controller.ts]
    ├── isLocalRequest() → Is this request allowed?
    ├── importSchema → Did it choose mcp or deepmind?
    └── importFeedArticles() → Collect stories using the steps in section 1

POST /api/sources                         [routes/source-routes.ts]
├── requireLocalJsonRequest() and readJson → Check and read the request
└── create()                              [controllers/source-controller.ts]
    ├── addSourceSchema → Check and tidy the source details
    └── addSource()                       [services/source-service.ts]
        ├── makeSourceKey() → Make a small label to spot a source saved twice
        ├── insertSource()                [repositories/source-repository.ts]
        │   └── Put the source in MySQL
        └── Send its new ID back; it starts switched off

PATCH /api/sources/:id                    [routes/source-routes.ts]
├── requireLocalJsonRequest() and readJson → Check and read the request
└── update()                              [controllers/source-controller.ts]
    ├── sourceIdSchema and editSourceSchema → Check the ID and changes
    └── editSource()                      [services/source-service.ts]
        ├── Start a transaction → Group the save steps so they can be undone
        ├── findSourceForEdit()           [repositories/source-repository.ts]
        │   └── Find the editable source and hold it until the edit finishes
        ├── Cannot edit it? → Finish and send a 404 answer
        ├── Changing its address? → sourceLocationSchemas checks the address
        ├── makeSourceKey() and updateSource() → Save the changes
        │   └── A new address switches the source off and clears its old checks
        ├── All went well? → Commit: keep the changes
        ├── Something failed? → Roll back: undo the changes
        └── Either way, give the database connection back when finished
```

PATCH means "change part of this saved item." Changing only a source's name keeps its previous check results and on/off setting.

## 6. The small helpers and terminal commands

| File or function | Its job in simple words |
| --- | --- |
| [config/env.ts](../server/config/env.ts): `readConfig()` | Read the settings and use defaults when needed. Keep passwords and keys private. |
| [config/database.ts](../server/config/database.ts): `db` | Keep one shared way to talk to MySQL. Open a connection when there is work to do. |
| [middleware/local-json-request.ts](../server/middleware/local-json-request.ts) | `isLocalRequest()` checks the address and where the request came from. `requireLocalJsonRequest()` also checks that source changes are sent as JSON. |
| [middleware/source-error-handler.ts](../server/middleware/source-error-handler.ts): `handleSourceError()` | Explain a source error without showing private database details. Express calls it when a source request fails. |
| Route body-error helpers | `handlePreviewBodyError()` and `handleImportBodyError()` explain request text the app could not read. If an answer already started, let Express handle the error. |
| [clients/ollama-client.ts](../server/clients/ollama-client.ts): `ollamaHeaders()` | Add the sign-in details for the AI server when needed. These stay on the backend. |
| Same file: `requestSummary()` | Give the AI its instructions and stories, wait for its answer, and stop if it takes too long. |
| Same file: `getModelList()` / `checkOllamaModel()` | Ask which models are available using `/api/tags`; check that our chosen model is listed. |
| [check-connections.ts](../server/check-connections.ts) | Run `checkMysql()` and `checkOllama()` to ask: can we reach MySQL and the chosen AI model? Print the answers in the terminal. |
| [import-articles.ts](../server/import-articles.ts) | A terminal way to collect a feed. Use `fetchRssArticles()`, then `saveArticle()` for each story. MCP is the default. Print saved/skipped counts and close database connections. |
| [helpers/article-text.ts](../server/helpers/article-text.ts): `articleText()` | Turn webpage text with tags into words we can read. |
| [app.ts](../server/app.ts): `createApp()` | Set up where requests go. Unknown API address? Send 404. It can also send the built website files. |

Summary and import controllers catch errors, print them in the terminal, and send a short message back. Source controllers let Express send errors to `handleSourceError()`. The website never receives the AI sign-in secrets from these steps.

## Start with these three files

1. [summary-controller.ts](../server/controllers/summary-controller.ts): decides what to do first, next, and last for a daily request.
2. [summary-service.ts](../server/services/summary-service.ts): picks stories and asks the AI to write about them.
3. [daily-summary-repository.ts](../server/repositories/daily-summary-repository.ts): puts daily answers in MySQL and reads them back.

Making summaries automatically on the first visit of the day, and refreshing the weekly overview from the blue-dot click, are still planned. They are not connected yet. See [Tasks](TASKS.md).
