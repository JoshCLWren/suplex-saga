# Intro dialogue and controls: browser receipt

Fresh career Kojiro Sakamoto vs Preecha Rattanakul, actual source models, Chromium local game at 1280×800, 1440×900, 1024×600 (smaller laptop window), 390×844 and 844×390. Same live match resized between sizes before choosing; separate fresh career for Wave Off.

The baseline fixed 38%-screen card overflowed the HUD: negative clearance is overlap, in CSS px. After the fix the normal-flow card remains between top and bottom HUD; its copy scrolls independently where space is limited. All three buttons have 44px height and hit-test to themselves. Clicking match details does not start the bout.

| Viewport | Before top/bottom clearance | After top/bottom clearance |
| --- | ---: | ---: |
| 1280×800 | 17.9 / 65.9 | 122.2 / 122.2 |
| 1440×900 | 55.9 / 127.9 | 172.2 / 172.2 |
| 1024×600 | -58.1 / -30.1 | 36.2 / 36.2 |
| 390×844 | 13.6 / 29.0 | 65.8 / 65.8 |
| 844×390 | -101.9 / -108.3 | 0 / 0 |

Actual Shake Hands at 844×390 and Wave Off at 390×844 each proceeded to a real player move menu; zero JS/HTTP errors. Both choices worked after first clicking details (still intro). No rules, staging or source assets changed. Screenshots kept local; no generated binaries in the repository. Mac-sized Chromium proof, not a physical Mac device.
