# `suplex`: the background agents control

A command in `~/.local/bin/suplex` on the owner's computer (not part of the game). Type it in any terminal.

| Command | What it does |
|---|---|
| `suplex` | Shows what is on or off, and what is not in the game yet |
| `suplex stop` | Stops the agents and the Dot prods; the editor stays up |
| `suplex stop all` | Stops the editor too |
| `suplex start` | Starts whatever is off |
| `suplex log dot` | Recent activity (also `agentastic` or `freebuff`) |
| `suplex help` | The controls and the merge message |

Editor: http://127.0.0.1:8010/file-editor. A reboot stops everything; `suplex start` brings it back.

## Merging

Nobody merges by hand. Paste this to Dot:

> Get dot/owner-timeline reviewed by a different model, join it into dot/editor-integration, then open one pull
> request into feat/opengame-wrestlers and merge it when every check is green. Do not touch main.
