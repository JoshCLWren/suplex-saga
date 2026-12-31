# Running Lariat · #495

Review candidate on `codex/lariat-reference-1231`, recovered from `99dbed8` onto `19778f9`. The prior Ready file stays on main. Restore that file alone to undo the animation. The move ID, Ready flag, price, eligibility, impact sound and end states are unchanged.

Josh’s [AJPW clip](https://media.tenor.com/zDh-E4AdVf0AAAAM/lariat-ajpw.gif) shows a loaded shoulder and a step through contact. [Hansen’s running lariat](https://media.giphy.com/media/dyX9jiekBVculeltJt/giphy.gif) shows how the arm opens as he closes the gap. The game retains the established back bump. Kojiro now runs in a separate lane, opens his right arm, turns his chest through Tane and brakes beyond him. A miss takes Tane off that line. A block stops Kojiro at raised forearms.

## Playback

Compare [shipped](before.gif) and [candidate](after.gif) at 24 fps. The [old keys](before-keys.jpg) and [new keys](after-keys.jpg) include the exact 770 ms impact, between the regular 750 and 792 ms samples. Also inspect the [miss](miss-keys.jpg) and [block](blocked-keys.jpg).

The two diagnostic cameras follow the midpoint from the side and front three-quarter. Production `loadMen` resolves the committed source-quality overrides for Kojiro Sakamoto and Tane Whakatau. Each clone uses `Skeleton`, `rosterMeasurements` and `filePlayback.draw(ms)`. Open `/file-editor` under `pnpm editor`, choose Running Lariat, these two wrestlers and the impact key. The title screen’s Import Move accepts the same JSON.

Checkpoint only. The shipped flag is preserved solely for branch-local Import Move testing. Main and #748 stay untouched. Still to verify reverse roles, floor and extra reference material. Recovered check results include a passing strict move check, title-screen import/reload and editor inspection. The old static bundle match failed, and the full test run had eight failures under load. Retest from source before deciding.

Second checkpoint. The first-pass previews above belong to ae39102. Its arm was hidden by Tane at the game’s fixed angle. The next pass rotates the entry in move space, extends the wrist target to brace the longer reversed arm, raises the departing boots, and uses the landing poses from #748 (3bf7aa7). The strict check passed. Replace these previews after re-rendering both roles. See [reference notes](references.md).
