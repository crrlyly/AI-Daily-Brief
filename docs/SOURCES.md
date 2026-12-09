# Sources

Automatic collection comes later. This page records what we checked during planning and how the app gets its information. **RSS and Atom** are feeds that websites can publish to list recent posts in a format programs can read. For now, the RSS client fetches one trusted feed predefined by the backend.

| Source | How we plan to use it and what we checked |
| --- | --- |
| OpenAI, Google DeepMind, Hugging Face, MCP | Use the official feeds. In planning, each returned HTTP 200 (OK) and RSS that could be read. [OpenAI](https://openai.com/news/rss.xml) · [DeepMind](https://deepmind.google/blog/rss.xml) · [Hugging Face](https://huggingface.co/blog/feed.xml) · [MCP](https://blog.modelcontextprotocol.io/index.xml) |
| Google News | Use search feeds to discover stories. The developer-tools search feed returned HTTP 200 and readable RSS in planning. [Query](https://news.google.com/rss/search?q=AI%20developer%20tools&hl=en-US&gl=US&ceid=US:en) |
| Anthropic and API changelogs | The official pages opened during planning. Before enabling collection, check each site's access rules and test the parser, the code that pulls fields such as the title and date from a page. [Anthropic](https://www.anthropic.com/news) · [Claude changelog](https://platform.claude.com/docs/en/release-notes/overview) · [OpenAI changelog](https://developers.openai.com/api/docs/changelog) |
| GitHub | Use the official Releases API for public repositories. Enter the repository as `owner/repo`, for example `ollama/ollama`. [API documentation](https://docs.github.com/en/rest/releases/releases#list-releases) |

## Reading article fields

`parseRssArticles()` in [rss-client.ts](../server/clients/rss-client.ts) uses `rss-parser` to read the XML. It returns the title, URL, source, publication date, and excerpt for each usable item. Items without a title or a usable HTTP or HTTPS link are skipped. Missing excerpts and missing or unreadable dates become `null`. The parser supplies a text excerpt from the feed description. Treat it as untrusted text.

## Fetching safely

`fetchRssArticles('mcp')` selects the exact official MCP feed URL defined in the backend. Calls supply the feed's ID. A URL from a saved source or from a caller never determines the download address.

Node's built-in fetch rejects redirects and gives the request and body reads one 10-second limit. The client counts bytes as they arrive and stops at 1 MiB (1,048,576 bytes). It reads the result as UTF-8 and rejects document type declarations, which can refer to outside files.

Arbitrary URLs and Atom feeds are deferred. Extract text from article pages only through site-specific integrations we have reviewed for permitted access. See the [source API](API.md#add-or-edit-a-source) for how duplicate source configurations are handled when saving.

For what readers should see about sources and evidence, see the [newsletter requirements](REQUIREMENTS.md#first-usable-version).
