# Actual seated recovery cell in the source-quality gym (#809)

Native GPT-6.2 Sol author, base main 45f777720538f30bbd83379b53d7796a67720cdd. Existing #785 actual reversal fixture reported the recovery asks a seated rise but Phaser drew IDLE. Reproduced on exact current support source before editing: `settleFrame('rise', 0)` requests existing POSE.SIT=23; neither generic gym catalogue nor curated sheets paint it. All eleven shipped source-quality 2048×2464 sheets had **0 alpha pixels** in that 256×224 cell. New independent regression test on baseline failed 12/12 (settlement membership + 11 actual empty cells).

## Small fix, no new pose
Add existing SIT frame to the shared `GYM_SHEET_FRAMES`. Generic gym painter now renders it automatically; all current rise/fall settlement IDs are in the same published frame list. No pose values, movement/hold mechanics, source 3D models, portraits, model scale, ring, or gameplay rules changed. The cached source-quality runtime continues to load its real model and matching immutable gym sheet.

Add `--rise-only` to existing `tools/roster/faces.mjs`: uses shared production `renderGymSheet` and its exact Poser/mat camera, renders only SIT, copies existing cache. The game sheet cell origin/dimensions are supplied directly by existing sheet layout. Browser canvas copy/re-encode rounded 0–42 incidental translucent RGBA pixels elsewhere in the original cache, so a narrow optional authoring-only Python/Pillow paste preserves **every original RGBA pixel outside the exact SIT cell**. The integrated generator emits a new correctly named SHA256-addressed lossless PNG. It never rewrites the existing portraits or other pose cells for rise-only mode.

```sh
# Pillow is needed only for this optional rise-only asset authoring operation.
CHROME_BIN=/path/to/chromium node tools/roster/faces.mjs --rise-only --model=kojiro-sakamoto
# On CPU-only low-memory hosts, use small batches with --model=... rather than retain 11 models in one browser page.
```

Actual browser used full-quality models with original textures/materials, all eleven single cells. Initial multi-model headless page produced seven successful renders then crashed due browser resource pressure; four remaining source models rendered successfully in two separate small batches, no continuing browser errors. Preserved only the SIT pixels of these actual render sheets using the same helper now integrated; Kojiro re-run with final generator returned exactly the same content hash `cb07ebf7` (idempotent actual command, exit 0). [Actual new SIT crops for all eleven source models](https://github.com/JoshCLWren/suplex-saga/blob/13a0dec01808c4895e960dc39ab89e4bbed5d90b/docs/evidence/gym-sit-frame-809/actual-sit-all.jpg) show full seated bodies, not a new painted pose or reference-only shape.

[Per-model exact pixel and asset receipt](parity.json): 5,306–8,303 nontransparent new pixels each, original SIT blank, new cell RGBA exact generated renderer output, **every RGBA sample outside the cell equal**. Content-hash paths changed only in the eleven gymSheet entries; original model/portrait/role identities unchanged. Eleven replaced generated cache paths removed from release tree (reproducible in Git history). New lossless cache bytes total 1,485,633 fewer than prior sheets. No added model/art/deployment costs.

## Verification scope
Final 1091 tests / 195 files green including 12 previously failing membership/real PNG alpha regression cases and existing immutable SHA test; typecheck/lint/source-size/format green. Optional Python authoring helper 2/2 focused exact RGBA/invalid-cell tests pass. Actual real browser sheet generator and before/after asset pixels verified; the earlier actual legal reversal fixture identified the missing frame. This is **not** a fresh full legal phone reversal or physical handset match proof. A release coordinator should include the actual recovery in the next combined legal 390×844 match/regression. No game mechanics or Ready status changes; no merge/deploy by author.
