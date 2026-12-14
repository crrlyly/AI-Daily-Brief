# Database

The design target is MySQL 8.4 with **InnoDB**, the part of MySQL that stores the tables and supports transactions. For connection settings, see the [setup guide](../README.md#connect-mysql-and-ollama). For the tested version and migration results, see [the Phase 2.1 verification](TASKS.md#phase-21--sources-table).

## Sources table

[Migration 001](../db/migrations/001_create_sources.sql) creates `sources`. A **migration** is a numbered SQL file that changes the table layout. Each source row describes one place the app can look for news.

| Columns | What they store |
| --- | --- |
| `id`, `name` | An ID MySQL assigns and a name you can read or edit. |
| `source_type`, `location` | How to read the source and where to find it. For example, a `feed` uses a URL and a `github` source uses `owner/repo`. The table also allows `reviewed_page` for individually reviewed websites. |
| `source_key` | A 32-byte key the app will generate from the source type and location. MySQL rejects another row with the same key. |
| `is_preset`, `is_enabled` | Whether the source comes with the app and whether it can be used. Both default to false. |
| `last_success_at`, `last_error`, `removed_at` | When it last worked, what went wrong most recently, and when it was removed. These start empty. Saving a removal time keeps the source row available for history. |

## Articles table

[Migration 002](../db/migrations/002_create_articles.sql) creates `articles`. Each row stores the title, URL, source name, and optional publication time and excerpt. Publication times are stored in UTC. [Migration 003](../db/migrations/003_add_article_body.sql) adds an optional `body` for readable text supplied by the feed. Existing rows keep their data, and reimporting can fill in an empty body.

[`saveArticle()`](../server/repositories/article-repository.ts) removes the part after `#` from the URL and makes a short, repeatable key from the result. MySQL allows only one row per key. The function returns `true` for a new row and `false` for a duplicate, so the import command can count both. A duplicate keeps the original row.

## Planned tables

| Area | Tables and constraints |
| --- | --- |
| Article evidence | `article_sources` can track additional sources and where each published claim came from. |
| Stories and summaries | `stories`, `story_articles`, `summary_cache`. Save summaries for reuse and match them by evidence fingerprint, model, prompt version, and schema version. |
| Work | `generation_jobs` and per-source checkpoints (saved progress). Keep the issue date, job status, the link to any previous attempt, and which worker currently has permission to finish the job. |
| Publication | `issues`, `issue_revisions`, `issue_stories`, `issue_citations`. Keep one issue per calendar date. Store timestamps in UTC, a shared time standard, and save each complete revision in a transaction. |

See the [publication flow](ARCHITECTURE.md#how-newsletter-generation-will-work) for how a transaction protects the published issue.
