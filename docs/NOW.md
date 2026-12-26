# Now: standing orders for the integrator

Loaded into every Claude Code session through `CLAUDE.md`, including after a compaction. Duet agents: ignore this
file and follow `docs/duet.md`. **Update "In flight" in the same step that changes it**, not at the end.

## Standing orders (owner's words, December 2026)

- **Never stop to ask what to work on.** Choose, say so, do it. Release verified work without asking.
- **Only this session can order art.** Keep the queue full, day and night. Send every order at once: Pillowfort
  takes several requests while painting. Never wait for one to finish before sending the next.
- **Record every ask** as its own issue the moment it is made. Search first. #8 is only the index.
- **Be ambitious.** The game is not done. No ending yet.
- Art is painted, never drawn in code. **Best version wins, not newest**: a painting replaces old animation only when
  it looks better in the game (`src/data/moves/pairs/winners.ts`). Film every case before shipping it.
- **Quality before features** while moves look bad (owner, December 26).
- Short reports; the owner has ADHD and is often on a phone.

## Work efficiently

- **Before starting or filing anything**, list open issues, claims and pull requests. If someone has it, leave it.
  A job filed for duet is theirs; if something urgent forces a stopgap, say so on the issue first.

- Do all independent steps in one go; write a script instead of repeating a step by hand.
- Before saying "all", count against the source list (on December 26 "all moves" meant 45 of 89).
- Before claiming art or a feature is missing, list what exists, including the art branch and the latest zip.
- Long jobs run in the background; carry on with something else.

## In flight (December 26, 11 AM Central)

- **The owner is voting on the moves (0.67.0, `#moves`).** Release nothing that changes how moves look or play until
  the votes are in. Read them with `db_list` on the game page, collection `votes`. Then: ship the winners.
- **Parked, unreleased:** local branch `release/heads` = head fix (#190) + hold shake (#196) + nearest-side throw
  out (#197) + painted winners list. The winners list is a placeholder; the votes replace it.

- **Holds stay locked (#120, mine).** Branch `feat/holds-lock-on`; rules in `src/systems/holds.ts`. Ruling in
  `game-design.md`. Released in 0.65.0.
- **Backlog (December 26):** the checklist is now issues. `area:*` labels wait for the next duet agents (match craft, city,
  show); give one a `lane:` label only when an agent may take it.
- **Merge round due:** duet pull requests #107, #108, #110, #111, #113, #114 are reviewed and waiting.
- **Browser session:** asked to pass three updates to dot (drop #104; new ruling on #97; agent for #118). No
  reply yet. 0.64.0 (head stopgap) is out, so the #118 agent may start.
- **Art queued:** v4 DDT and tilt-a-whirl, `title_art_order.txt`, `career_art_order.txt`, `team_art_order.txt`
  (all in `docs/guides/`). Firefox clicking is done by the session "Overnight PR merge queue handoff"; ask it.
  Download the zip yourself (`~/.local/bin/ff-tab`), import new sheets into `art/two-man-suplex-test`
  (worktree `/mnt/extra/josh/suplex-art-wt`), look at them.
- **Duet:** three agents started from `docs/duet.md`, issues #94 to #104. Merge `reviewed` pull requests with a
  green check; take `needs-art` and `needs-owner`.
- **One job, one owner.** #118 (test agent): heads and everything in `build-pairs.py`. Moves lane: audits
  #101 to #103 and the 45 single-man moves. Mine: reviewing merges, releases, art orders and checking new art.
- **Game page:** artifact `4e84d488-1d1b-445f-9c16-43d39164eae4`, updated to 0.67.0. Strip the bundle's source map
  line; copy changed assets too.
- **Hourly check:** a session-only cron job. If `CronList` is empty, create it again.
