# Fist Drop #450 evidence

Typed Draft completion of `moves/fist_drop.json` (was hit-only). Reference: Jerry Lawler
flying fist drop, driving fist into grounded opponent head/forehead
(https://en.wikipedia.org/wiki/Professional_wrestling_aerial_techniques).
Preserved hit timing/rules/legal start (attacker standing, foe down); striking hand is a
fist windup through impact. Added distinct miss (receiver rolls away, fist hits mat,
attacker recovers standing) and blocked (receiver raises both forearms, attacker stops
higher and recoils). Attacker ends standing, defender down in all outcomes.

Actual poser, full-source Kojiro/Tane, continuous 24fps: hit 53 frames both casts +
opposite, miss/blocked 45 frames both casts. `move:check` ok; `move:clips` advisory 28;
reference strip, typecheck, lint, file-size, format pass (bundled equivalents, no pnpm).
Draft only; legal in-game 390x844 and Josh visual decision still required before Ready.

## Review fix (Sol CHANGES at 9fd8cc90)
Actual reference viewed: Jerry Lawler flying fist drop clip
https://www.youtube.com/watch?v=r1SmpgQ8zDw (fist cocked high on second rope, drops
fist to grounded opponent forehead, lands kneeling). This typed ground move matches the
cocked fist, drop to forehead and kneeling landing from standing legal start.
Miss: striking fist target lowered to mat level beside the rolled-away receiver.
Blocked: fist stops higher/back at raised two-forearm guard. Miss/blocked GIFs re-rendered
both casts; key stills inspected before rerender.

## Second review fix (Sol CHANGES at 8b07f137)
Guard block kept. Miss: attacker drops lower/pitches forward, fist target at mat level
beside shin, receiver rolls lower along mat; miss-opposite.gif added. Hit: recoil poses
raise hips/back and fist quickly after impact for clean space around receiver head.
Hit/miss GIFs re-rendered both casts plus opposite.
