# API

The API is how the browser asks Express to do something. A **route** combines an HTTP method such as `GET` with a path such as `/api/health`.

## Implemented

| Route | Behavior |
| --- | --- |
| `GET /api/health` | Returns HTTP 200 (OK) and `{"status":"ok"}` when Express is reachable. To check MySQL and Ollama, run the separate connection command in the [README](../README.md). |
| `POST /api/sources` | Adds a custom source and returns HTTP 201 (Created). The new source starts disabled. |
| `PATCH /api/sources/:id` | Updates the name or location of a custom source and returns HTTP 200 (OK). |

For example, opening [the health route](http://127.0.0.1:5173/api/health) while the development app is running shows the same JSON the browser reads. Unknown API routes return HTTP 404 (Not Found) with a JSON error.

### Add or edit a source

Send JSON from the local app or a command-line client on the same computer. For example, send this body to `POST /api/sources` to add the Ollama releases repository:

```json
{"name":"Ollama Releases","sourceType":"github","location":"ollama/ollama"}
```

Use `sourceType: "feed"` with an HTTPS URL for RSS or Atom. A successful reply includes `id`, `name`, `sourceType`, `location`, and `isEnabled`. Use that ID to edit the source. For example, send `{"name":"Ollama Release Notes"}` to `PATCH /api/sources/7` to rename source 7.

Changing the location keeps the ID, clears the previous check results, and disables the source. Renaming keeps the existing enabled state and check results. Express checks the location format at this step. Live source checks come later.

An invalid request returns 400. A write from a different browser origin returns 403. A missing, removed, or preset source returns 404 when you try to edit it. A duplicate location returns 409. A request that is too large returns 413, a non-JSON request returns 415, and an unavailable database returns 503.

## Planned

| Route | Behavior |
| --- | --- |
| `GET /api/newsletters/latest` | Get the latest published issue and the result of today's generation separately. |
| `GET /api/newsletters`, `GET /api/newsletters/:date` | Get the archive in pages of results, or get one issue by its date. |
| `POST /api/generation-jobs`, `GET /api/generation-jobs/:id`, `POST /api/generation-jobs/:id/retry` | Start, check, or retry a job that runs in the background. A start returns 202 (Accepted) while work continues. If a job is already running, a second start returns 409 (Conflict) and the active job ID. |
| `GET /api/sources`, `DELETE /api/sources/:id`, `POST /api/sources/:id/test` | List or remove sources, or test a source while it is disabled. |

`:date` and `:id` are placeholders for a real date or ID.
