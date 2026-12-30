# Top Rope Shooting Star Press • #672 • draft PR #673

Only moves/top_rope_shooting_star_press.json is claimed here. Leave the other nine available. Recheck claims, alternate names and files before picking them up. No camera, match or editor changes.

## What to inspect first

- Compare the tuck in [the Halifax photo](https://commons.wikimedia.org/wiki/File:Shooting_Star_Press.jpg) and the inversion in [WWE's compilation still](https://www.wwe.com/f/2019/02/20150204_Fury--5ee5197002f78c42a34c5e226a1bbaec.jpg). I could inspect stills only. Review [Air Bourne](https://www.wwe.com/videos/evan-bourne-s-breathtaking-shooting-star-press) and [the compilation](https://www.wwe.com/videos/24-out-of-this-world-shooting-star-presses-wwe-fury-february-8-2015) frame by frame before approval.
- Based on #669's transverse landing, limb targets and reactions. #671 informed the separate timelines. The pad is at (-1.50, 1.30, 0) for diving in pose.ts and limbs.ts. The first five keys keep both soles targeted at lateral offsets ±0.12 m. Confirm that both boot meshes stay planted through launch at 0.58 s.
- At unit scale the hips leave at x = -1.28 m and y = 2.20 m. Forward travel to hit is 1.53 m. Vertical rise follows 3.25t − 4.905t² with t in seconds since takeoff. The arch key reaches 2.737 m. Check the hands and boots at inversion for clipping out of the camera, particularly #577. Corner height is absolute while start height scales. Inspect the transition on short and tall rigs.
- The forearm block lands at 1.565 s, chest press at 1.597 s and bare mat at 1.638 s. Inspect forearm reach, the close pass of the trailing boots and the miss roll near the far ropes. Resolve any early contact, overlap or drift before approval.

## Outstanding validation

The workspace failed to start. Only separate structural and trajectory checks ran here. No actual roster or painted mesh render has been inspected. CI's ordinary match smoke test excludes drafts.

```sh
id=top_rope_shooting_star_press
pnpm move:check "moves/$id.json"
for a in small medium huge; do
  for b in small medium huge; do
    pnpm move:clips "moves/$id.json" "$a" "$b"
    pnpm move:strip "$id" --reference all "$a" "$b"
  done
done
pnpm check
pnpm format:check
```

Use poseSequence and momentAt on painted_a.glb and painted_b.glb and the private roster where available. Inspect mirrored corners at 390×844, 844×390 and desktop from gameplay, reverse and elevated views. Review slow motion and frame-step takeoff, apex, impact and recovery. Keep draft pending independent review. Capture the hit GIF and H.264 reel only after those checks.

## Other requested moves • unclaimed reference leads

These are candidates for footage review, not watched footage. Check technique and camera coverage before using them.

- [Double axe handle](https://www.youtube.com/watch?v=1LYU3gOkmG8) • outside dive, use for arm timing only.
- [Diving leg drop](https://www.wwe.com/videos/xavier-woods-delivers-an-incredible-leg-drop-to-gunther-off-the-top-rope) • separate the seat landing from thigh contact.
- [Double foot stomp](https://www.youtube.com/watch?v=lRCOPoWBrXQ) • inspect both soles and rebound.
- [Senton bomb](https://www.youtube.com/watch?v=46a0qXbJIOQ) • select a compact early rotation.
- [Swan dive senton](https://www.wwe.com/videos/jeff-hardys-daring-swanton-bomb) • compare extension duration against the compact senton.
- [450 splash](https://www.youtube.com/watch?v=bE9594gNolQ) • track the tuck and opening separately.
- [Phoenix splash](https://www.youtube.com/watch?v=QQ43xTlrQfc) • track shoulder direction independently of the forward flip.
- [Blockbuster](https://www.youtube.com/watch?v=m-UlQcuyXGI) • frame-step capture and release.
- [Avalanche hurricanrana](https://www.wwe.com/videos/bron-breakker-hits-an-incredible-top-rope-hurricanrana-on-carmelo-hayes-nxt-stand-deliver-2023-highlights) • identify shoulder contact and the last frame of pad support for each wrestler.
