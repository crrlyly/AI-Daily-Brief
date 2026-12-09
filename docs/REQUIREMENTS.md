# Requirements

## First usable version

- Run the personal app on Windows. React, Express, and MySQL run on the PC. Express uses the Ollama API that is already running on another computer. Keep the design ready to run elsewhere later.
- Start generation manually in the MVP, the first usable version of the product. Focus on AI releases, API changes, coding agents, Model Context Protocol (MCP), plugins and skills, and useful engineering techniques. Let useful evidence determine the issue's length. One well-supported story is enough.
- Link to sources and label the evidence for each story, such as article text, release notes, a feed excerpt, or a headline. Prefer primary sources, such as a release announcement from the team that built the tool. Avoid old or repeated stories unless there is a meaningful update. If only a headline is available, label it and keep the coverage within what the headline says. Show which sources were unavailable.

## Daily issues and retries

- Keep a browsable archive with one issue per calendar day in a configurable time zone. Use `America/New_York` by default.
- When a same-day update passes validation, preserve relevant stories, merge meaningful changes, and mark additions or updates. Keep the original publication time and show when the issue was last successfully updated.
- Keep the current issue if a run fails or finds nothing new. Reuse collected evidence and valid summaries when retrying. Show “No significant AI updates today” when collection succeeds and finds no useful stories. Give collection and generation failures their own messages.

## Source controls

- Turn preset sources on or off. Add, edit, test, and remove custom public RSS, Atom, and GitHub sources. RSS and Atom are standard web feeds that list recent posts.
- Show when each source last worked and any retrieval error. Keep links and citations in old issues even after a source is edited or removed.

Daily scheduling comes later. YouTube, cloud deployment, and user authentication are outside the MVP implementation.
