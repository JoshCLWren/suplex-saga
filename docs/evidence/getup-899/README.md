# Grounded get-up evidence (#899)

Reference actually inspected: https://tenor.com/view/wwe-wrestler-jump-get-up-sike-gif-16621158
(media https://media1.tenor.com/m/hfS_-JWbABAAAAAC/wwe-wrestler.gif, 58 frames).
Frames inspected: 0, 5, 10, 16, 21, 26, 31, 36, 42, 47, 52, 57.
Observed: back-down stillness, roll onto side with elbow/hand planted (26),
knee drawn underneath with hand support (31), hands-and-knees weight shift (36-42),
then foot plant/push toward standing. Face-down and side-down sequences reuse the
same elbow, knee-under, hands-and-knees and foot-plant contacts in that order.

Actual-model proof rendered locally with the game poser for Kojiro Sakamoto and
Tane Whakatau, frames FLAT, FACE_DOWN, SIDE_DOWN, GETUP_ROLL, GETUP_ELBOW,
GETUP_KNEE, GETUP_HANDS_KNEES, GETUP_FOOT, GETUP_FACE_PUSH, GETUP_CROUCH and IDLE.
Generated screenshots/GIFs are not committed, per assignment. Root, facing, actor
size, 580ms recovery window, stamina cost and initiative rules are unchanged.

Correction after Josh rejected frames 88-90 as twisted/floating: intermediate
half-roll poses replaced with fully lying side-down, seated roll, kneeling elbow
prop and prone face-push. Lying poses now ground on the actual skinned mesh
surface instead of lowest joint plus guessed body depth. UPSIDE_DOWN restored
to frame 11 (it had collided with SIDE_DOWN at 88). Deterministic guards in
tests/getupPoseGuards.test.ts fail on the old half-roll/collision/no-support
poses; they do not claim visual quality. Corrected Kojiro/Tane frames rendered
and inspected locally in game and mirrored angles with a floor line; generated
media not committed.
