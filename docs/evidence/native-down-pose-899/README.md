# Snap Suplex: preserve exact downed pose

390×844 actual source models Kojiro/Tane, normal legal player Quick Jab and legal rival Snap Suplex. Test-only AI preference selects Snap from its filtered legal options and two hit rolls are controlled; damage, stance, recovery and turn rules unmodified. After both native hits, both wrestlers are down by the authored outcome. Kojiro's combined stamina/health ratio is higher, so he recovers and Tane stays on the mat. This is the expected race, not a reversed damage outcome.

[Before](before.jpg) shows the generic straight-leg coffin support frame; [after](after.jpg) captures the actual authored bent-limb pose. Tane world anchor x185.9759/y538.7012, common scale1.03573, HP146/166 and STA67/85 are unchanged. Kojiro HP114/135 STA79/85, x343.088/y538.7012. Both runs show the same legal Pin/Camel Clutch/Stomp/Elbow Drop menu, no JS/HTTP errors. Patched Tane support sprite alpha0, one retained actual-model snapshot; Kojiro's discarded snapshot is gone after recovery. Screenshots occur at slightly different camera settle times; the actor world anchors and scales are identical.

[Raw receipt](receipt.json). No pin geometry or continuous get-up polish claimed here. 21 focused tests, typecheck, lint, file-size pass.
