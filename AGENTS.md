# AI Daily Brief

- Work one approved phase at a time. Check [TASKS.md](docs/TASKS.md) first. Update it as checks pass or blockers appear. Get approval before starting the next phase, committing, or pushing.
- Use TypeScript. Keep React code in `client/`, Express code in `server/`, migrations in `db/migrations/`, and automated tests in `tests/`. Create folders as real code needs them. See [ARCHITECTURE.md](docs/ARCHITECTURE.md) for the folder map.
- Express owns MySQL and remote Ollama access. Keep credentials in local environment variables, use parameterized SQL, and keep service responses and credentials out of user-visible errors. Run the app on loopback during the MVP.
- Prefer official feeds and APIs. Review site-specific extraction before enabling it, and treat fetched content as untrusted data. Preserve citations and publish only complete, validated issues.
- Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Verify UI changes in a browser. Use `npm run check:connections` for live dependencies and report skipped checks.

## Code organization

- Keep each file focused, use descriptive names, and keep imports going in one direction. Avoid circular dependencies, empty folders, and libraries or abstractions added just to fit the layout.
- Keep frontend components focused on rendering and user interaction. Put relative `/api` requests in frontend services. Keep state local when one page owns it. Use a store for shared application state when needed and context for scoped values.
- Define HTTP endpoints in routes and delegate request and response handling to controllers. Put business rules in services, database queries in repositories, and external integrations in clients.
- Put concerns shared across HTTP routes in middleware. Validate inputs at boundaries with Zod. Keep background work in jobs and LLM prompt text separate from application logic.

## Documentation Writing Style

- Assume the reader knows basic programming, React, Node.js, and SQL. Explain unfamiliar architecture, AI, infrastructure, and development terms when they first appear.
- Use everyday language. Explain what each important part does, why it exists, and how it works with the rest of the app.
- Break complex processes into short steps. Use practical examples, diagrams, or analogies when they make the explanation easier to follow.
- Preserve requirements, security rules, commands, code examples, machine-readable frontmatter, and agent instructions.
- Keep the docs in sync with the code and clearly mark planned work.

See [README.md](README.md) for setup, [REQUIREMENTS.md](docs/REQUIREMENTS.md) for product behavior, and [ARCHITECTURE.md](docs/ARCHITECTURE.md) for boundaries and data flow. Consult [DATABASE.md](docs/DATABASE.md), [API.md](docs/API.md), or [SOURCES.md](docs/SOURCES.md) before changes in those areas. Record significant decisions and their reasons in [DECISIONS.md](docs/DECISIONS.md).
