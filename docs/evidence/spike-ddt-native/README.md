# Spike DDT — native Draft salvage
Base main 19778f94. Stable game ID `ddt_spike`, original rules unchanged. Reuses the independently reviewed hit-only reference Draft `d845d89e` (Sol), specifically `moves/ddt_spike_reference_draft.json`, not the obsolete 2D DDT branch. `ddt_spike` on main was empty. The original lifted silhouette, shoulder-guide contact, impact at 1.16s, roll and seated attacker ending at 2.30s remain; floor clearance numbers corrected and new miss and blocked tracks added. The staged animation does not model real-world technique or a targeted neck/head grip. [The original professional wrestling motion reference](https://media1.tenor.com/m/Hwy6xRA4mLYAAAAC/bobby-roode-glorious-ddt.gif) (Roode/Ziggler) was inspected again.

The source-quality actual Kojiro Sakamoto / Tane Whakatau GLBs and game move-file poser were sampled at all named hit keys plus 24Hz (70 unique times/casting). Miss: 30 samples/casting. Block: 27/casting. Distances below are actual deformed vertices (matching region bone weight >0.55); not exact surface-surface intersection tests. Units cm; negative floor means below the mat.

| Hit measure | Kojiro attacking | Tane attacking |
|---|---:|---:|
| Lowest receiver head over whole hit | +1.87 | +2.70 |
| Lowest receiver torso over whole hit | +1.18 | +7.35 |
| Lowest attacker torso over whole hit | +4.83 | +0.80 |
| Minimum attacker left/right boot | +0.02 / +0.02 | −1.25 / +0.02 |
| Shoulder-guide sampled gap at impact | 0.29 | 0.17 |
| Receiver head floor at impact | +2.14 | +4.06 |

Original primary head at impact was −1.61cm. Original primary receiver settled torso was below mat by 2.95cm; original reverse attacker boots in release/recovery were as much as 11cm below mat. Both corrected in the new hit; reverse launch left boot still briefly penetrates 1.25cm. The larger reversed receiver/attacker profiles yield differing floor support, including raised torso; no universal size approval.

Miss is an actual sidestep, no impact. Block uses matched open hands at opposite shoulders and a braced disengage; no hit damage. Miss and blocked skin-sampled boot minima all positive in both casting orders (at 24Hz+keys). The airborne-to-level solver transition may still produce jerk. 

Actual current visual evidence: [full primary hit GIF](hit-primary.gif), [full reversed hit GIF](hit-reverse.gif), [paired hit frames](hit-frames.jpg), [miss and block paired frames](other-outcomes.jpg). Each hit GIF uses all 70 timed rendered samples, original materials; miss and blocked sheets use named keys. Blocked left/right sampled open-hand-to-shoulder distances at 0.42s: primary 0.04 / 0.07cm, reverse 0.10 / 2.00cm.

Remaining: the receiver's shoulder/forearm or attacker-body silhouette can obscure exact contact during the staged fall; reverse down pose is less grounded, and receiver's roll/recovery can be stiff. The sidestep lift-to-plant is somewhat abrupt. No owner visual approval, no claim of triangle collision absence, no actual 390×844 game/phone match test, no Ready promotion.
