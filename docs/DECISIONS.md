# Decisions

| Decision | Reason |
| --- | --- |
| Own Git repository inside the project folder | Git can track this project's history separately from the parent folder. |
| One npm package with separate React and Express entry points | An entry point is the file that starts a part of the app. One package shares install and run commands. Separate starting files keep browser code apart from server-only connections and credentials. |
| Same-origin API in the built app and a Vite proxy during development | React can use the same API paths in both modes without a separate server address in the browser code. See [how a request flows](ARCHITECTURE.md#follow-a-request). |
| MySQL with SQL written directly and the `mysql2` driver | MySQL is the project's chosen database. The driver lets Node talk to MySQL. Writing SQL directly makes it easier to see what changes the tables and which database updates must succeed together. |
| Existing remote Ollama with backend-only settings | Use the model server already running on another computer. Express keeps its credentials private. Separate connection checks let you open the app before entering credentials. |
| Built-in fetch and `rss-parser` for the MVP | The backend selects the exact URL, so the custom downloader for arbitrary public URLs is unnecessary for this phase. `rss-parser` reads the downloaded XML and returns items directly. Using its `parseString()` method keeps all fetching and limits in our code. See [feed safeguards](SOURCES.md#fetching-safely) and the [parser documentation](https://github.com/rbren/rss-parser#usage). |
| Planned MySQL-backed background jobs and transactional daily revisions | The browser can get an initial reply while work continues. Using MySQL for progress and publication lets retries reuse finished work and keeps the last good issue available if publishing fails. See the [generation workflow](ARCHITECTURE.md#how-newsletter-generation-will-work). |
