# Agent success metrics

The live board measures delivery, not busyness. A fresh branch, round, or message is activity only.

Every two-hour window it shows:

- `main merges`: reviewed work actually integrated into `main`.
- `green reviewed PRs`: work that has independent review and passing checks and can be merged.
- `open PRs`: review backlog, not success.
- `issue updates`: issue-board claims, evidence, and progress updates.
- `needs Josh`: explicit owner decisions that block work.

Success means `main merges` or `green reviewed PRs` is greater than zero. Branches and agent rounds help explain progress but never substitute for delivery.
