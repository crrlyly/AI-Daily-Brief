# Project glossary

Use this page when a project term is new to you. When we introduce a new concept, add one entry that explains what it means, why it helps, and where we use it. Update an existing entry if the term is already listed.

## Running and checking the app

| Term | What it means and why it helps here |
| --- | --- |
| **API route** | A method and path that tell the server what the browser is asking for. For example, React calls `GET /api/health` to find out whether Express can answer. |
| **Client-side pagination** | The browser keeps an already loaded list and displays one part at a time. Intelligence Stream selects up to four stories with `slice()`. Next and Previous do not fetch or generate more summaries. |
| **React key** | A value React uses to identify a component. When that value changes, React starts that component with fresh local state. The stream's key includes the selected date and saved update time so another briefing or version starts on page 1. |
| **Environment variable** | A named setting read at startup. It lets you change the app's settings without editing its code. For example, `OLLAMA_BASE_URL` points Express to your model server. Your local `.env` holds settings and is ignored by Git. |
| **JSON** | A text format for structured values such as objects and lists. Daily summaries store their heading, text, and source cards together in a MySQL JSON column. `JSON.stringify()` turns the object into text for saving; `JSON.parse()` turns it back into an object after reading. |
| **Fixture** | A controlled example used in a test. A local stand-in Ollama server makes it possible to test timeouts and bad replies without depending on your remote computer. |
| **Health check** | A small request that tells you whether a service can answer. The browser's health check confirms it can reach Express. A separate command checks MySQL and Ollama. |
| **Lockfile** | A record of the exact package versions used by the app. `npm.cmd ci` reads `package-lock.json` so another install can use those same versions. |
| **Loopback** | An address that points back to your own computer. Express listens on `127.0.0.1` so the app is reachable from your PC. |
| **Proxy** | A middle step that forwards a request. During development, Vite forwards `/api/health` to Express, so React can use the same path during development and in the built app. |
| **Same origin** | A page and API share the same protocol, host, and port. In the built app, Express serves both, so the browser can use paths like `/api/health` directly. |

## Working with sources and AI

| Term | What it means and why it helps here |
| --- | --- |
| **CDATA** | An XML section that tells the reader to treat its contents as text. Some feeds wrap descriptions in CDATA, so the RSS parser reads those descriptions along with ordinary tag text. |
| **DNS lookup** | Finding the numeric network address for a website name. For the predefined RSS feed, Node handles this as part of downloading the feed. |
| **Evidence label** | A note about what the app could read. Today uses *Article text* when Ollama could read the article body and *Headline only* when the preview could show only the headline and original link. |
| **Large language model (LLM)** | A model that can work with text, including producing summaries. The planned generator will give an Ollama model selected source material and check its answers before publication. |
| **Model tag** | Part of a model name used to choose a particular version or variant. For example, in `example-model:latest`, `:latest` is the tag. The Ollama check looks for the configured model. |
| **Primary source** | Information from the person or organization that made the announcement. A tool's official release notes can provide direct evidence for a newsletter story. |
| **Prompt** | Instructions and information sent to a model. We plan to keep newsletter prompts separate from app code so the instructions can be reviewed and updated in one place. |
| **RSS and Atom** | Standard web feeds that list recent posts in a form programs can read. The app will use feeds where available instead of building a custom way to read each site. |
| **Timeout and retry** | A timeout stops waiting after a set time. A retry makes another attempt after a temporary problem. The Ollama model check uses a timeout and retries once for temporary connection or server errors. |
| **XML parser** | Code that reads tags in an XML document and spots broken structure. The RSS client uses one to read a feed and check for the expected tags. |

## Saving work and publishing issues

| Term | What it means and why it helps here |
| --- | --- |
| **Connection pool** | A small group of database connections that requests can borrow and return. Express uses one pool to save source edits without opening a new connection for every request. |
| **Background job** | Work that keeps running after the browser gets an initial reply. The planned newsletter job can collect and summarize articles while the browser checks its progress. |
| **Checkpoint** | A saved point in a job. If a run stops after collecting articles, the planned retry can reuse them and pick up from there. |
| **Deduplication** | Finding repeated copies or overlapping coverage of the same story. The planned brief groups them so one announcement appears as one story. |
| **Job lease** | A time-limited claim on a job. In the planned worker, it allows recovery after an interruption and helps prevent two workers from publishing the same run. |
| **Migration** | A numbered SQL change that creates or updates tables. The project will keep migrations in `db/migrations/` so changes can be applied in order. |
| **Schema** | The layout and rules for data. A database schema describes tables and columns. A response schema describes the fields an API or model response should contain. Both help the app reject data it cannot handle. |
| **Transaction** | A group of database operations that succeeds or fails together. A source edit uses one to hold the row while Express reads and updates it. The planned publisher will also use transactions to save issues and their citations together. |
