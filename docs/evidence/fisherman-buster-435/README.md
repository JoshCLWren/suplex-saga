# Fisherman Buster #435 evidence

Authored empty Draft `moves/fisherman_buster.json`, rules preserved (grapple, foe standing,
stamina 24, momentum 15, power 1.35). Kept Draft; no merge/deploy.

Reference studied before animating: Kevin Owens fisherman buster on Sami Zayn,
WrestleMania 37,
https://tenor.com/view/kevin-owens-brainbuster-sami-zayn-wwe-wrestle-mania37-gif-22801460
(3.5 s clip, 10 fps, 35 frames). Observations from extracted frames: front facelock with
the near leg hooked, defender lifted vertical/inverted with the hooked leg held bent,
attacker falls back to seated, defender upper-back/head impact at about frame 18 / 1.8 s,
defender rolls to seated dazed then flat, attacker stays down seated behind him. The clip
entry is a top-rope counter; this file's rules say foe standing, so the entry is adapted
to a standing front facelock plus leg hook with the same lift, hold, fall and impact.

Outcomes:
- Hit (2.86 s, down/down): facelock, right arm hooks defender's near (left) leg, crouch
  load, lift to a brief vertical hold with hooked leg bent, attacker falls back seated,
  defender lands upper back/head at 2.02 s (`impact`, slam), legs folded over, then
  settles flat clutching his head while the attacker sits up.
- Miss (1.30 s, standing/standing): defender slips the facelock sideways, the leg-hook
  reach whiffs low (whoosh at `leg_reach`), both reset to guard.
- Blocked (1.34 s, standing/standing): defender braces in close, catches the hooking
  wrist and puts a hand on the attacker's chest (`brace`, hit sound), stalls the lift,
  shoves off to guard.

Evidence: continuous actual-model GIFs (game poser, sourceQualityModels Kojiro Sakamoto /
Tane Whakatau) at 24 fps: hit (70 frames), miss (32) and blocked (33) in both castings
from the game angle, plus hit/miss/blocked from the opposite angle. `hit-keys.png` is the
real-model key-pose strip. Key poses were inspected from both angles before the full
render; the leg hook reads at load and in the vertical hold, impact is upper back with
the attacker seated, no floor penetration or needless walking in either casting.

Checks (no pnpm binary in this shell; bundled equivalents run):
- `move:check moves/fisherman_buster.json` ok.
- `move:clips` advisory: 88 capsule overlap intervals, mostly facelock/leg-hook/draped-arm
  grapple contact (the Ready vertical suplex base reports a comparable count). Advisory
  only, not a mesh test.
- `move:strip --reference all medium medium` ok; real-model strip hit ok both castings.
- typecheck, lint, file-size, format check ok. Full vitest: 1180 passed, 2 failed; both
  are environment/pre-existing in this worktree (vercelSafety expects
  `.github/workflows/deploy-production.yml`, absent from this checkout; a
  top_rope_shooting_star_press prone test timed out at 5 s under render load). Neither
  touches this move; CI on the PR is the authority.

Residuals: capsule grapple-contact advisories as above; legal in-game match proof and
Josh visual decision still required before Ready. Independent different-model review
requested.
