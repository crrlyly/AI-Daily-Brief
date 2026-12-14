# Sources

Automatic collection comes later. This page records what we checked during planning and how the app gets its information. **RSS and Atom** are feeds that websites can publish to list recent posts in a format programs can read. The backend currently supports MCP and Google DeepMind.

| Source | How we plan to use it and what we checked |
| --- | --- |
| OpenAI, Google DeepMind, Hugging Face, MCP | Use the official feeds. In planning, each returned HTTP 200 (OK) and RSS that could be read. [OpenAI](https://openai.com/news/rss.xml) · [DeepMind](https://deepmind.google/blog/rss.xml) · [Hugging Face](https://huggingface.co/blog/feed.xml) · [MCP](https://blog.modelcontextprotocol.io/index.xml) |
| Google News | Use search feeds to discover stories. The developer-tools search feed returned HTTP 200 and readable RSS in planning. [Query](https://news.google.com/rss/search?q=AI%20developer%20tools&hl=en-US&gl=US&ceid=US:en) |
| Anthropic and API changelogs | The official pages opened during planning. Before enabling collection, check each site's access rules and test the parser, the code that pulls fields such as the title and date from a page. [Anthropic](https://www.anthropic.com/news) · [Claude changelog](https://platform.claude.com/docs/en/release-notes/overview) · [OpenAI changelog](https://developers.openai.com/api/docs/changelog) |
| GitHub | Use the official Releases API for public repositories. Enter the repository as `owner/repo`, for example `ollama/ollama`. [API documentation](https://docs.github.com/en/rest/releases/releases#list-releases) |

## Reading article fields

`parseRssArticles()` in [rss-client.ts](../server/clients/rss-client.ts) uses `rss-parser` to read the XML. It keeps an explicit body when provided. The MCP feed supplies article text in its description. DeepMind typically supplies a teaser or an empty description. Items without a title or usable web link are skipped.

If a saved article has no feed body, the preview can read text sections from reviewed HTTPS article paths on `deepmind.google` and `blog.google`. It uses a ten-second timeout and follows at most one redirect after checking its destination. An unavailable page is **Headline only**. Fetched text is treated as untrusted data.

## Fetching safely

The RSS client accepts the predefined IDs `mcp` and `deepmind`. The backend maps them to the exact feed URLs. See [Import articles](../README.md#import-articles) for the commands.

Node's built-in fetch uses its default redirect behavior and a 10-second timeout. An unsuccessful HTTP response stops the check. The client reads the response as text, then checks its length against a limit of 1,048,576 characters before parsing.

Arbitrary URLs and Atom feeds are deferred. Extract text from article pages only through site-specific integrations we have reviewed for permitted access. See the [source API](API.md#add-or-edit-a-source) for how duplicate source configurations are handled when saving.

For what readers should see about sources and evidence, see the [newsletter requirements](REQUIREMENTS.md#first-usable-version).
