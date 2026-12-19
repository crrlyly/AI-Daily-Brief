# AI Daily Brief

- Read the global coding style guide at `~/.codex/CODING_STYLE_GUIDE.md` for personal coding preferences. Use this file for AI Daily Brief's project conventions.
- Work one approved phase at a time. Check [TASKS.md](docs/TASKS.md) first. Update it as checks pass or blockers appear. Get approval before starting the next phase, committing, or pushing.
- Use TypeScript. Keep React code in `client/`, Express code in `server/`, migrations in `db/migrations/`, and automated tests in `tests/`. Create folders as real code needs them. See [Folder Structure](docs/ARCHITECTURE.md#folder-structure) for the folder map.
- Express owns MySQL and remote Ollama access. Keep credentials in local environment variables, use parameterized SQL, and keep service responses and credentials out of user-visible errors.
- Prefer official feeds and APIs. Review site-specific extraction before enabling it, and treat fetched content as untrusted data. Preserve citations and publish only complete, validated issues.
- Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Verify UI changes in a browser. Use `npm run check:connections` for live dependencies and report skipped checks.

## MVP-First Development

- Prioritize getting the core functionality working before introducing additional complexity.
- Implement only what is necessary to satisfy the current requirements.
- Prefer simple, readable, and maintainable solutions.
- Defer advanced security measures, extensive edge-case handling, performance optimizations, unnecessary abstractions, and production-level infrastructure until the full MVP is built and working. During MVP development, add only safeguards essential to safe operation.
- Maintain basic security, input validation, and error handling.
- If additional improvements are identified, explain their purpose and obtain approval before implementing them.
- Record deferred improvements in `TASKS.md` and revisit them incrementally after the full MVP is complete.
- Before exposing the application to real users, untrusted inputs, or sensitive data, review and implement the necessary deferred security and reliability improvements.

## Code organization

- Keep each file focused, use descriptive names, and keep imports going in one direction. Avoid circular dependencies, empty folders, and libraries or abstractions added just to fit the layout.
- Keep frontend components focused on rendering and user interaction. Put relative `/api` requests in frontend services. Keep state local when one page owns it. Use a store for shared application state when needed and context for scoped values.
- Follow the responsibilities in the [folder structure](docs/ARCHITECTURE.md#folder-structure). Validate inputs at boundaries with Zod. Keep background work in jobs and LLM prompt text separate from application logic.

## Backend readability

- Export controller, service, and repository functions individually with clear names. For example, an Express route should import its `create` or `update` handler directly.
- Import the shared `db` pool from `server/config/database.ts`. It reads environment settings with defaults and opens connections when queries run. Tests must load their test environment before importing the pool.
- Prefer straightforward control flow and named intermediate values. Ask before using a function that builds a group of handlers, passing shared dependencies through several layers, or introducing an advanced pattern for a specific benefit.

## Documentation Writing Style

- Assume the reader knows basic programming, React, Node.js, and SQL. Explain unfamiliar architecture, AI, infrastructure, and development terms when they first appear.
- Use everyday language. Explain what each important part does, why it exists, and how it works with the rest of the app.
- Break complex processes into short steps. Use practical examples, diagrams, or analogies when they make the explanation easier to follow.
- Preserve requirements, security rules, commands, code examples, machine-readable frontmatter, and agent instructions.

## Documentation Maintenance

- Treat each file below as the source of truth for its topic. Link to the relevant section instead of repeating large passages. Keep a short explanation when it helps the reader stay on the page.
- Read only the documentation relevant to the current task. Update affected pages in the same change as the implementation, keep them in sync with the app, and label planned work clearly.
- Keep explanations concise and beginner-friendly. Get approval before creating any additional documentation files.
- Update [ARCHITECTURE.md](docs/ARCHITECTURE.md) in the same change whenever the folder structure, application architecture, component responsibilities, or data flow changes.
- Use the [application-flow-tree skill](<C:/Users/Carly Chick/Documents/Obsidian Vault/My Vault/Skills/application-flow-tree/SKILL.md>) to maintain [BACKEND_FLOW.md](docs/BACKEND_FLOW.md) in the same change whenever backend entry points, routes, function calls, jobs, or read/write behavior change. Update the affected branches, not a duplicate tree. Keep planned behavior in TASKS.md until implemented; styling-only changes do not require a backend-tree edit.

| File                                    | What it owns                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------- |
| [README.md](README.md)                  | How to set up, run, and connect the app.                                                 |
| [AGENTS.md](AGENTS.md)                  | Project-specific instructions for agents, including when to verify work and update docs. |
| [REQUIREMENTS.md](docs/REQUIREMENTS.md) | What users should be able to do and what belongs in the first usable version.            |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Folder structure, component responsibilities, and how data moves through the app.        |
| [BACKEND_FLOW.md](docs/BACKEND_FLOW.md) | Current backend function-call trees, execution order, and short plain-language walkthroughs. |
| [API.md](docs/API.md)                   | Which requests each endpoint accepts and what it returns.                                |
| [DATABASE.md](docs/DATABASE.md)         | What MySQL stores, including tables, columns, and database rules.                        |
| [SOURCES.md](docs/SOURCES.md)           | Which sources are supported or planned and how the app can retrieve them safely.         |
| [TESTING.md](docs/TESTING.md)           | What each automated test checks and how to run it.                                       |
| [TASKS.md](docs/TASKS.md)               | Phase progress, completed checks, and blockers.                                          |
| [DECISIONS.md](docs/DECISIONS.md)       | Why significant design choices were made.                                                |
| [glossary.md](docs/glossary.md)         | Plain-language definitions of project terms.                                             |

Prioritize working functionality. Introduce additional complexity only when justified by current requirements.
