# German suplex v2 builder repair check

This is the builder's visual and measurement report (gpt-6.2-astra), not an independent approval. It addresses the ten findings on PR #303.

1. The rear clasp now uses outward elbow poles and a direct two-bone wrist solve across B's front abdomen, with both hands aimed inward. The original 35–38 cm hand separation no longer appears. The actual hand-proxy endpoints are 5.0–5.3 cm apart over GIF frames 9–40.
2. B's forearm grasp reads the third grip column and follows both of A's forearms. The full grasp window now has mandatory contact checks: measured capsule gaps on GIF frames 10–20 are -6.8 to -5.7 cm left and -6.7 to -5.6 cm right, within ordinary depth tolerances.
3. Protracting A's shoulders using the elbow values and carrying B at the closer waist position keeps the arms bent. Actual left and right upper-arm/forearm angle through GIF frames 21–29 is 94.0–111.8 degrees. The visual sheet shows B carried against A rather than arm's length above.
4. Shape-preserving, continuous-tangent Hermite interpolation and smoother phase progress reduce the launch/arch discontinuities. Pop warnings remain (A 45, B 39 cm/frame², down from 54/73); no pop rules were disabled.
5. Recovery no longer translates the whole rig rigidly: the root rolls toward the camera while the foot targets progress from their anchors to the roll/recovery positions, and the arms follow a release path.
6. A's near forearm and palm support the roll: in GIF frame 54 the near forearm proxy is -0.7 cm at the mat, hand 2.5 cm above, then the near calf/knee and feet take the weight. The ending turn faces B.
7. Bridge compression/restoration, a single leg kick and settling legs are keyed; B's arm path lowers the arms after the release instead of keeping them raised.
8. Both A planted feet/support windows now last through 1483 ms (the held bridge). Measured max foot-proxy displacement through the bridge is 3.6 cm for either foot. All planted/support and upper-back impact checks pass.
9. All former hard-coded phase landmarks are sheet phase data; the timing, grip, table and recovery instructions drive the family. The existing shared posing and replay code is unchanged.
10. Reset the old caps and ran the actual full render, visually checked the 18-frame sheet, then regenerated overlap caps with the project's unmodified cap_overlaps.py. All pre-cap errors were within the physical waistlock from 117–1617 ms; no contact-depth, ground, support or impact errors remained. 47 capped capsule pairs, the largest 26 cm including margin; that proxy depth warrants independent visual scrutiny, and is not a claim of physical mesh intersection or independent approval. No tolerance changes or caps outside the declared window. The old baselines were restored byte-for-byte.

The v2 evidence still needs the independent reviewer. The shared exact-JSON comparison's cross-machine last-decimal discrepancy reported by the reviewer was not changed: shared code remains out of scope. The exact builder/replay test on this Blender 5.3.0 environment passed (79 frames, worst 0.0022 mm).
