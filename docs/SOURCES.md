# Sources

Automatic collection comes later. This page records what we checked during planning and how the app should get its information. **RSS and Atom** are feeds that websites can publish to list recent posts in a format programs can read.

| Source | How we plan to use it and what we checked |
| --- | --- |
| OpenAI, Google DeepMind, Hugging Face, MCP | Use the official feeds. In planning, each returned HTTP 200 (OK) and RSS that could be read. [OpenAI](https://openai.com/news/rss.xml) · [DeepMind](https://deepmind.google/blog/rss.xml) · [Hugging Face](https://huggingface.co/blog/feed.xml) · [MCP](https://blog.modelcontextprotocol.io/index.xml) |
| Google News | Use search feeds to discover stories and prefer the original publisher in the issue. The developer-tools search feed returned HTTP 200 and readable RSS in planning. [Query](https://news.google.com/rss/search?q=AI%20developer%20tools&hl=en-US&gl=US&ceid=US:en) |
| Anthropic and API changelogs | The official pages opened during planning. Before enabling collection, check each site's access rules and test the parser, the code that pulls fields such as the title and date from a page. [Anthropic](https://www.anthropic.com/news) · [Claude changelog](https://platform.claude.com/docs/en/release-notes/overview) · [OpenAI changelog](https://developers.openai.com/api/docs/changelog) |
| GitHub | Use the official Releases API for public repositories. Enter the repository as `owner/repo`, for example `ollama/ollama`. [API documentation](https://docs.github.com/en/rest/releases/releases#list-releases) |

## Fetching safely

- Accept custom RSS and Atom feeds over public HTTPS. Check the actual destination and recheck each redirect, when a server sends us to another address. This prevents a feed URL from sending the app to a private service.
- Limit response size, waiting time, and retries. Reject invalid feeds and duplicate source configurations.
- Disable external XML entities so reading a feed cannot cause the XML parser to load other files or URLs. Extract text from HTML only through site-specific integrations we have reviewed for permitted access.
- Report unavailable sources. Label the evidence for each story so a reader can tell whether the summary came from article text, release notes, a feed excerpt, or only a headline.
