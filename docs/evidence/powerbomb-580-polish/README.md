# Powerbomb draft: one supported forward rotation

Refs #580; continues the useful typed work in #743/#744 and #767. The original Draft blob `8a0281c580704a17a02503292d952b0b0a3eab90` remains recoverable on main. Revised move blob `146d40ee33b5f0497ed97c01e621e548d0f2aef0`. **Draft only**, no promotion, deployment, game mechanics, renderer, model, or source asset changes. Rules, sizes, all outcome metadata, four named contacts, every key ID/time, 1.85s impact and 2.62s duration unchanged. Miss is byte-equivalent as parsed JSON to the previous Draft.

## Visually inspected real references

- [Kevin Nash / Triple H Jackknife Powerbomb](https://media1.tenor.com/m/FcQnyymUO00AAAAC/kevin-nash-jackknife-powerbomb.gif): all 35 frames inspected. Preparation/crouch (0–9), inversion/lift (12–15), quick supported turn and shoulder perch (16–22), forward drive and upper-back bump (23–28), legs rebound and lifter stands (30–34).
- [JBL / Eddie Guerrero Powerbomb](https://media1.tenor.com/m/VNW3tSVMT74AAAAC/john-bradshaw-layfield-jbl.gif): all 28 frames inspected; use only the inversion and shoulder seat (frames 0–12) as a second recognizable lift reference. This variation lands on a table, so its landing is not the reference for the ordinary ring move.

Correction after the first preview showed an awkward flip: old receiver pitch reverses from 153° through 55° to 8°, visually curling the body back through the lifter. New receiver travels 135°→170°→230°→298°→350°→364° with steady intermediate interpolation. His feet rise overhead; torso rotates on the far side while attacker holds the waist, then thighs; after the seated catch, pitch goes through 354°→330°→296°→278°→264° at release/impact, without wrapping angles numerically. Initial fold and compression have greater real separation, seat legs are spread to clear the attacker's head and the defender's hands avoid his own thighs; landing arms and attacker recovery are open and clear. Block had the same prior fold/head convergence (26–29cm head/head capsule proxy at brace), fixed by using the clear fold and resisted shoulder contact before both stand again. No extra hit/damage or new pose metadata.

## Actual proof

Uses actual full source-quality Kojiro Sakamoto and Tane Whakatau GLBs and the game's shared `readMove`, `rosterMeasurements`, Skeleton and `filePlayback`, full material/light. Game viewing angle and opposite raised side are rendered together at every sample. 24fps uniformly interpolated continuous clips, plus every named key in the frame sheets (hit 80/cast, miss 27/cast, blocked 29/cast, 272 samples x two angles). No screenshots reused from different poses; miss unchanged so its exact prior render retained. Zero page errors in all six streams. These are isolated actual model move previews, **not a full legal match test**, no claim of physical phone visual proof or full ring/rope fit.

| Outcome | Kojiro → Tane | Tane → Kojiro |
|---|---|---|
| Hit | [continuous](primary-hit.mp4) · [all samples](primary-hit-all.jpg) · [impact](primary-hit-impact.jpg) | [continuous](reverse-hit.mp4) · [all samples](reverse-hit-all.jpg) · [impact](reverse-hit-impact.jpg) |
| Miss | [continuous](primary-miss.mp4) · [all samples](primary-miss-all.jpg) | [continuous](reverse-miss.mp4) · [all samples](reverse-miss-all.jpg) |
| Blocked | [continuous](primary-blocked.mp4) · [all samples](primary-blocked-all.jpg) | [continuous](reverse-blocked.mp4) · [all samples](reverse-blocked-all.jpg) |

- Strict current move checker passed. Exact parsed rules/outcome metadata, contact IDs/spans, timings and unchanged miss verified separately; hosted CI still required.
- [Raw measured evidence](measurements.json): actual geometry skins (source geometry/bind matrices/weights preserved, texture refs omitted **only** in CPU diagnostic); 24Hz+keys. Both attacker soles remain on mat when planted (0/0.1cm). Defender head minimum +1.9/+4.2cm at .64s compression. Waist palms max 1.53cm to sampled hip surfaces at .94 arc, thigh palms max .35cm from unfold through release. At catch/seat/brace sampled thigh→shoulder distances 0.46–5.12cm, thigh→head 5.9–11.5cm. Primary back impact -0.1cm from mat and head +5.6cm; reverse torso +5.6cm at impact, +6.7cm at final settling, arms/boots closer to mat. Reverse has a small visible residual offset due differing actual body/gear shape; not zero contact clearance or mesh collision guarantee. Some earlier fold/grip capsule overlap proxies remain; these are conservative approximations, not actual skin intersection proof.
- The isolated neutral mat grid and actual models reveal the new continuous supported rotation, not free-flipping through the lifter. Full-match readiness acceptance requires owner visual approval and independent review before status change, then legal game path.

Authored with native GPT-6.2 Astra. Model independence required before Ready.
