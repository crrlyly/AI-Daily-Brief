# API

The API is how the browser asks Express to do something. A **route** combines an HTTP method such as `GET` with a path such as `/api/health`.

## Implemented

| Route | Behavior |
| --- | --- |
| `GET /api/health` | Returns HTTP 200 (OK) and `{"status":"ok"}` when Express is reachable. To check MySQL and Ollama, run the separate connection command in the [README](../README.md). |

For example, opening [the health route](http://127.0.0.1:5173/api/health) while the development app is running shows the same JSON the browser reads. Unknown API routes return HTTP 404 (Not Found) with a JSON error.

## Planned

| Route | Behavior |
| --- | --- |
| `GET /api/newsletters/latest` | Get the latest published issue and the result of today's generation separately. |
| `GET /api/newsletters`, `GET /api/newsletters/:date` | Get the archive in pages of results, or get one issue by its date. |
| `POST /api/generation-jobs`, `GET /api/generation-jobs/:id`, `POST /api/generation-jobs/:id/retry` | Start, check, or retry a job that runs in the background. A start returns 202 (Accepted) while work continues. If a job is already running, a second start returns 409 (Conflict) and the active job ID. |
| `GET /api/sources`, `POST /api/sources`, `PATCH /api/sources/:id`, `DELETE /api/sources/:id`, `POST /api/sources/:id/test` | List, add, edit, or remove sources. You can test a source while it is disabled. |

`:date` and `:id` are placeholders for a real date or ID.
