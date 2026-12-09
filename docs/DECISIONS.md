# Decisions

| Decision | Reason |
| --- | --- |
| Own Git repository inside the project folder | Git can track this project's history separately from the parent folder. |
| One npm package with separate React and Express entry points | An entry point is the file that starts a part of the app. One package shares install and run commands. Separate starting files keep browser code apart from server-only connections and credentials. |
| Same-origin API in the built app and a Vite proxy during development | Same-origin means the page and API share the same protocol, host, and port. A proxy forwards requests. This lets React use `/api/health` in both modes without a separate address in the browser code. |
| MySQL with SQL written directly and the `mysql2` driver | MySQL is the project's chosen database. The driver lets Node talk to MySQL. Writing SQL directly makes it easier to see what changes the tables and which database updates must succeed together. |
| Existing remote Ollama with backend-only settings | Use the model server already running on another computer. Express keeps its credentials private. Separate connection checks let you open the app before entering credentials. |
| Node HTTPS and `saxes` for RSS checks | Node can connect to the exact IP the client checked while keeping certificate validation. The approved `saxes` parser checks XML tags and entities. Its repository is archived, so keep its job limited to parsing bounded input and reject document type declarations. See [feed safeguards](SOURCES.md#fetching-safely). |
| Planned MySQL-backed background jobs and transactional daily revisions | A background job can keep working after the browser gets an initial reply. Saving progress in MySQL lets a retry pick up where it left off. A transaction publishes a complete revision in one step, so the last good issue stays readable if something fails. The amount of useful evidence determines issue length. |
