# Reachable first-gym injury treatment

Base: main `bcd256a9436aab49e00c5e7af7d3a3f107284279`. Author: native GPT-6.2 Sol. Issue #822.

Persistent match injuries can disable strikes, throws, or taunts and reduce strength. The original gym lobby offered only bookings/rest; it could not use the starting Physio Kit or purchase a replacement. Three regression checks on the previous lobby failed, including the existing-kit action and the no-kit purchase action; the current four tests exercise the real lobby renderer and actual game-state treatment/shop/old-save paths. No new medicine, healing rule, shop, NPC, or economy.

## Actual 390×844 game proof

The current source was bundled with the ordinary game move loader and actual source-quality Kojiro/Tane/Darius models in a local browser. A fixture exposed the existing state/injury recording and save methods only in the test bundle: no production hook or build artifact. The injuries were deliberately recorded through the actual existing `recordMatchInjuries` API, rather than claiming naturally acquired injuries; the $54 shortage is a controlled fixture. All subsequent treatment, save/reload and booking actions used the visible game controls.

1. Create a normal Kojiro career, $110 and one kit, lobby unchanged for a healthy wrestler.
2. Record sprained wrist, save, reload title, Continue Saga. Old saved injury visible with "No strikes" and Use Physio Kit (x1).
3. Use the existing kit. Injury cleared, one kit consumed, $110 preserved, treatment section hidden. Reload/Continue again and verify all three persisted.
4. Record tweaked back with no remaining kit. Buy Physio Kit ($55), exact cash $110→$55 and inventory 0→1, injury remains until actual Use. Use clears it and consumes the replacement.
5. Record bruised ribs and set cash $54 to exercise insufficient funds. Buy button correctly disabled, "Need $1 more to buy a kit." The injury is still present.
6. Click existing Tane singles booking, ring the bell, wait for the actual legal action menu. Both real wrestlers and referee displayed; Kojiro HURT and "BRUISED RIBS (No taunts)" remain visible, with legal actions available. The menu layout contains no battle-log text, so that optional observer returned null; the asserted menu and screenshot establish successful match entry. No whole-match claim.

Zero page JS errors and HTTP failures. Browser software rendering, not a physical phone. No deployment.

- [Visible phone state progression](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-treatment-822/treatment-phone.jpg).
- [Actual injured ordinary match menu](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-treatment-822/injured-normal-match.png).
- [Browser state receipt](actual-state.json).

The underlying `clearNeckInjury` and `buyItem('neck_brace')` methods still own healing, inventory, existing item cost and save behavior. Tests additionally cover neck and ordinary injury together, a stale click after battle begins, double-use/purchase prevention, and normal strength restored.
