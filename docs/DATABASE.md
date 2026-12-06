# Database

The local MySQL service answered with version **8.0.41**. Phase 1 includes a separate sign-in check that reads the server version without changing anything. The sign-in check still needs a configured account.

The design target is MySQL 8.4 with **InnoDB**, the part of MySQL that stores the tables and supports transactions. The app still needs its **schema**, or table layout, and **migrations**, or numbered SQL files that apply changes to that layout. Check what the installed server supports before choosing the version the first migration must run on.

## Planned tables

| Area | Tables and constraints |
| --- | --- |
| Sources and evidence | `sources`, `articles`, `article_sources`. Use unique source identities and article IDs or fingerprints (short identifiers made from content) to avoid saving duplicates. Archive removed sources and preserve where each published claim came from. |
| Stories and summaries | `stories`, `story_articles`, `summary_cache`. Save summaries for reuse and match them by evidence fingerprint, model, prompt version, and schema version. |
| Work | `generation_jobs` and per-source checkpoints (saved progress). Keep the issue date, job status, the link to any previous attempt, and which worker currently has permission to finish the job. |
| Publication | `issues`, `issue_revisions`, `issue_stories`, `issue_citations`. Keep one issue per calendar date. Store timestamps in UTC, a shared time standard, and save each complete revision in a transaction. |

A **transaction** saves a group of changes together. For example, if saving a citation fails, today's update can be rolled back and the previous issue stays readable.
