# Background agents

Everything Claude set up on December 29 to keep work going without a Claude session. For Josh and any agent.

## The one command

`suplex` shows what is on and what is not on `main`. `suplex stop`, `suplex stop all` (editor too),
`suplex start`, `suplex log dot|agentastic|freebuff`, `suplex help`. `suplex` does not control Capy.

## Watching them live

`suplex watch freebuff` or `suplex watch agentastic`. Leave with Ctrl+b then d; the agent keeps running. Freebuff's
view is read-only. Without `suplex`: `tmux attach -r -t freebuff-loop`, and
`tail -F ~/.local/state/agent-loop/agentastic.log`. Dot is in Firefox; Capy is in its app.

## What runs

Each is a temporary systemd user unit: `systemctl --user status <unit>`, `journalctl --user -u <unit>`.
A reboot removes them all; `suplex start` brings back all but Capy.

| Unit | What it does | Script | Ends |
|---|---|---|---|
| `nudge-dot.timer` | Every 10-15 min: clicks Dot's Firefox tab, sends one of seven asks plus standing rules, puts Josh's tab back | `nudge-dot` | 12 hours |
| `agent-loop-agentastic` | A job, push to `dot/local-agentastic-*`, rest 10-15 min, repeat. **No sandbox: full access to the computer** (Josh's choice) | `agent-loop` | 12 hours or 3 quick failures |
| `agent-loop-freebuff` | Same, typed into tmux session `freebuff-loop` (`tmux attach -t freebuff-loop`) | `agent-loop` | same |
| `agent-loop-agy` | Stopped: agy is out of free usage until about January 1 | `agent-loop` | off |
| `move-editor` | http://127.0.0.1:8010/file-editor from `../suplex-saga-editor-live` | `tools/move-editor/serve.mjs` | reboot |
| `capy` | The Capy app, debug port 9222; thread "Bug hunt Suplex Saga" | `capy.cjs` | closing the app |

The scripts run from `~/.local/bin/`. Copies are in `tools/agents/`: after editing one, run
`cp tools/agents/{suplex,agent-loop,nudge-dot,watch-agents} ~/.local/bin/`.

## Changing what they do

- Agent jobs and rules: the `jobs=(...)` lists and `brief=` line in `agent-loop`, then `suplex stop && suplex start`.
- Dot's messages: `asks=(...)` and `rules=` in `nudge-dot`. Takes effect on the next prod.
- Capy: type in the app, or `node tools/agents/capy.cjs "Bug hunt Suplex Saga" "your message"`.
- Dot by hand: first tab in Firefox. `~/.local/bin/ff-tab '^Dot' paste 933 1002 message.txt send` (clicks are in
  window pixels of a maximised 1920x1040 window; it takes the lock other agents share).

## Folders

| Folder | Used by |
|---|---|
| `../suplex-saga-editor-live` | the editor you have open |
| `../suplex-saga-extract-agentastic` | Agentastic |
| `../suplex-saga-review-freebuff` | Freebuff |

`git worktree list` shows the rest, which are older work.

## State files

`~/.local/state/nudge-dot/`: `until` (stop time; delete to get 12 more hours), `n` (which ask is next), `seen`
(branches already reported).

## Getting work into the game

Open a pull request into `main`, merge when checks pass, bump `version`, tag it. Agent work waits on
`dot/*` and `capy/*` branches until someone does that.

Use `suplex live` for one update or `suplex board` for the refreshing tmux board.

The watcher checks the local agent services and remote branch heads every
15 minutes. To install it, copy `tools/agents/suplex-agent-watch.service` and
`tools/agents/suplex-agent-watch.timer` into `~/.config/systemd/user/`, then run
`systemctl --user daemon-reload` and
`systemctl --user enable --now suplex-agent-watch.timer`.
