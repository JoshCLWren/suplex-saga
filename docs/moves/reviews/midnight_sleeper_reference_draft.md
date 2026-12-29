# Sleeper Hold: reference-only draft

Separate candidate: `moves/midnight_sleeper_reference_draft.json`. The original empty
`moves/midnight_sleeper.json` stays untouched; this is not ready for matches.

Reference actually inspected: [Roddy Piper and Ricky Steamboat, archival still in The Wrestler, May 1982](https://commons.wikimedia.org/wiki/File:Roddy_Piper_applying_a_sleeperhold_on_Ricky_Steamboat,_circa_1982.png).
The [WWE Piper profile](https://www.wwe.com/superstars/roddypiper) also identifies the signature move.
The visual design uses the behind-the-opponent silhouette, cooperative lowering and theatrical reaction.
The still does not document timing or release: those are authored for this fictional game.
The pose deliberately uses shoulder support contacts, not neck contact or pressure; the safe
shoulder-led silhouette is an approximation and needs owner review, not a claim of exact recreation.

![Hit outcome reference capsule strip](../../evidence/midnight-sleeper-reference-hit.jpg)

Commands from the repository root:

```sh
pnpm move:check moves/midnight_sleeper_reference_draft.json
pnpm move:strip midnight_sleeper_reference_draft --reference all
pnpm move:clips moves/midnight_sleeper_reference_draft.json medium medium
pnpm check
```

Observed the side and front reference capsule strips for hit, miss and blocked.
Hit has a rear approach, named contact, held, release and recovery. Miss steps away; blocked
raises a defensive check and recovers. Both start and end states keep the opponent turned away.
All three outcome files are in one draft. No special size variations authored.

Checks: strict move checker passed; 151 test files, 835 tests passed; typecheck, lint and file-size
gate passed. At 30 Hz reference sampling, collision warnings improved from 19 to one:
blocked 0.647 s, hand/hand 2 cm (defensive check). Hit and miss report zero cross-wrestler capsule
overlap intervals. Actual posed soles at authored mat contacts differ from the mat by no more than
2.2 cm; the maximum sampled foot-target discrepancy is 7.5 cm during airborne steps
(the target changes meaning from sole to ankle). Actual held shoulder target discrepancy rounds
to 0 cm for the medium reference rig. Capsules and reference soles are estimates; no clipping,
appearance, size-pair fit or full-match claims are made for the real wrestler meshes. Inspect
with the real models and refine the silhouette before Ready.
