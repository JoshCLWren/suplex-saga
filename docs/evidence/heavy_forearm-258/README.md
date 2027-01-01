# Heavy Forearm · #258

External Codex (OpenAI GPT-6). The original move ID, rules and Draft status are unchanged. I adapted guard and recovery poses from the existing Forearm Smash. Heavy Forearm takes a single left step, loads the rear leg and rotates over the planted foot. The defender turns away and staggers, steps clear, or braces with raised arms. Both finish standing.

| Attacker | Hit | Miss | Blocked |
| --- | --- | --- | --- |
| Tane | [Hit](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/heavy_forearm-258/tane-hit.gif) | [Miss](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/heavy_forearm-258/tane-miss.gif) | [Block](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/heavy_forearm-258/tane-blocked.gif) |
| Kojiro | [Hit](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/heavy_forearm-258/kojiro-hit.gif) | [Miss](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/heavy_forearm-258/kojiro-miss.gif) | [Block](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/heavy_forearm-258/kojiro-blocked.gif) |

[Impact sheet](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/heavy_forearm-258/impact.jpg) shows the three outcomes in order, Tane first then Kojiro. Each sample pairs the game direction with an elevated opposite view. The source-quality starter GLBs use the game loader, measured skeletons and filePlayback on a fixed diagnostic floor. Each GIF includes 30 samples at 24 fps through the clamped endpoint. GIF delays round to centiseconds. No live match or phone acceptance.

## Reference

[Nikki Bella and Brie Bella, Royal Rumble](https://tenor.com/view/nikki-bella-forearm-smash-brie-bella-wwe-royal-rumble-gif-16143064) · [exact GIF](https://media1.tenor.com/m/zYmZL2YwVq4AAAAC/nikki-bella-forearm-smash.gif). Inspected 27 frames, zero-based. The arm folds as the shoulder loads in frames 3–5. The forearm crosses the upper chest at frame 6, with contact partly obscured by 7. The head and shoulders whip away in 8–10. The game keeps the stagger in the ring and omits the over-rope exit.

## Contact

At frame 11 (0.45833 s) the right lower-arm vertices came within 0.5 mm of the head/neck/upper torso for Tane and 1.0 mm for Kojiro. The respective hand gaps were 138.1 and 158.3 mm. Miss clearance exceeded 36 cm. Against the raised left forearm and hand the nearest forearm samples were 7.0 and 8.3 mm. This small separation merits review. These are unsigned skinProximity vertex samples, without a signed collision test.

One reference capsule warning remains at 0.428 s during the block, the defender's left hand against the attacker's upper arm by 3 cm. Inspect that transition in both casts. No Ready promotion, merge or deployment.
