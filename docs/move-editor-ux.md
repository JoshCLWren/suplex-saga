# Posing a move on desktop

Design for [#619](https://github.com/JoshCLWren/suplex-saga/issues/619), not a working editor. The [approved plan](plan-move-editor.md) wins. Build on the existing editor after [#617](https://github.com/JoshCLWren/suplex-saga/issues/617) supplies the runtime poser. Edit the [move file](https://github.com/JoshCLWren/suplex-saga/blob/99614ac2054522f3032bcebbe0b41d0dd1ae159d/docs/move-file.md), not a Blender sheet or a clip. There is one move document: no shadow rig, parallel list of moves, or stored bone rotations.

## One edit, from start to finish

Open a move and choose any two roster men. Above the viewport show the result (hit, miss, blocked), pose name and time, selected man/limb and edit scope. **Base pose** is the default; **This size pairing** says, for example, “small attacker / huge defender.” Changing the preview men never changes the file. Show when an existing override masks a base edit. Editing an override copies the effective man into that pairing's full override on the first change; it never changes the base or the opposite man.

1. Scrub to the problem and pause. Click a hand or foot, or select it by name. Handles take precedence over scenery; when bodies overlap, choose attacker or defender explicitly. “Defender’s left hand” means his left, not screen left.
2. Drag the handle. A free target moves in the view plane through its original position; depth stays fixed. For depth, switch view or grab the depth axis. Keep the click offset so the hand doesn't jump to the cursor. Show the target and the solved limb tip separately when they cannot meet. #617 bends the whole limb; the editor never stretches a bone to hide an unreachable target.
3. A drag at a key changes that key. Between keys, offer **Add pose here** or **Edit nearest key**; do not silently bake a frame. Show before/after ghosts while dragging. Release commits; Escape or a cancelled pointer restores the original. Empty-space navigation never edits a pose.
4. Undo once to restore the whole gesture, including inserted poses, changed offsets and blended neighbours. Redo reapplies it. Numeric edits use the same transaction; camera, selection and playback do not enter pose history. Give #620 one committed edit for its history/autosave, not one save per pointer event.

## Anchors, move and turn

A lock badge says **what stays fixed and relative to what**. Dragging hips must not drag planted feet; moving the defender must carry the attacker's gripping hand with the defender's body part.

| Selection         | What the author changes                                                                                                                                                                                | What is preserved                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Free hand or foot | Drag a target; show coordinates relative to start or the selected corner, in metres. Offer a body or ring target by name.                                                                              | Convert the pointer's world point back to the selected anchor and attacker's authored axes; never save screen coordinates, preview scale or mirrored bones.                           |
| Planted foot      | **Plant here** captures the sole/heel/toes at the mat, or a named ring target and offset. **Unpin** releases at the selected key; a step needs a lifted key before the next landing.                   | Keep that anchor through the selected contact span. Moving the body or changing views cannot move the anchor. Do not turn on intentional slide automatically.                         |
| Gripping hand     | **Grip…** picks man, body part and local offset, and sets hand shape to grip. **Adjust grip** edits the offset deliberately; **Release** writes a new target/shape for the release key.                | Repeat the same part-relative target through the grip span, not the same world point. Preserve separate forearm/support contact records. A grip badge is not itself a new file field. |
| Hips / body       | **Move** has three translation axes and plane handles. **Turn** has labelled facing, pitch and roll rings. Rotate around that man's hips. Show degrees and allow numeric entry, including a full turn. | Write hips and authored angles in the guide's order; an authored full turn must not collapse to zero. Re-solve free limbs and constrained contacts, not the other man's root.         |
| Head / hands      | Aim the head (nod/turn); choose open, fist or grip. Allow palm, elbow or knee direction when the natural bend is wrong.                                                                                | No raw skeleton joint editing. A relaxed target is distinct from a grip; a fist alone does not create a contact.                                                                      |

Show where a lock starts and ends before extending it. Releasing one planted foot must not unpin the other. A hold's `heldPose` is a playback boundary, not the same as pinning an editor handle. Preserve its release poses. Ropes/pads use named ring anchors; a held weapon previews the result's prop, holder, hand, pose interval and authored angles. Do not invent a weapon coordinate system or run weapon physics in the editor.

## Views and inspection

Front (right/up), side (forward/up), and top (right/forward) are fixed orthographic views of the authored ring axes. Show axis arrows, the mat, ropes and corner marker. Pan and zoom without rotating a fixed view. Game view uses the match camera and ring rather than an approximate lens; **Frame both** restores framing without changing the move. Switching views keeps the same pose, selected handle and edit scope. Any orbit inspection is separate from the fixed views.

Ghosts show the immediately preceding/following keys; a distinct before-edit outline compares the same instant, same sizes and same camera. Ghosts never receive clicks. Show solver warnings on the affected men/parts in red **and in words**, e.g. “At impact, defender's left hand cannot reach its target.” Show #617’s measured depth/distance where available; do not infer penetration from a 2D overlap, or mark unmeasured geometry clear.

## Blend a correction without moving the hit

Default to **This key**. **Blend nearby** shows the affected keys and a draggable time range on each side. For a wrist corrected by +6 cm at a key, the centre receives +6 cm, an existing key halfway to either boundary receives +3 cm, and the boundaries receive zero. Use elapsed seconds, not frame index. Apply offsets from the gesture's original snapshot on every preview so repeated pointer events cannot accumulate drift. Preserve original key times, easing, result, impact identity, and unrelated channels.

Blend in the edited channel's authoring space; for rotations preserve signed, unwrapped travel. Stop at an incompatible anchor/target change, a plant or grip boundary, a held/release boundary, or an impact key not itself selected. Don't blend across outcomes, into another size scope or through a lock. A locked interval keeps one anchor; changing the anchor across the interval is an explicit, single undoable edit, not a softened slide. Preview all affected poses before commit.

## Three.js choices and ownership

The current stage and handles import **three.js 0.170.0**. Use the same pinned Three instance and matching addons. Reuse the game's roster loading and #617's rig/pose resolution; the old editor's Blender export and quaternion joint manipulator are not the serialization model.

- [Raycaster](https://github.com/mrdoob/three.js/blob/r170/src/core/Raycaster.js) picks dedicated handle meshes and intersects a fixed drag plane. Use a pick layer and generous pointer targets, not whichever skinned triangle happens to be under the mouse.
- [TransformControls](https://github.com/mrdoob/three.js/blob/r170/examples/jsm/controls/TransformControls.js) supplies translation planes/axes and rotation rings. Attach it to an editor-only target under the scene; add its `getHelper()` for r170. Convert its change to a typed move edit and call #617. Do not attach the gizmo directly to a bone and persist its transform. Disable camera navigation for the entire gesture.
- [OrthographicCamera](https://github.com/mrdoob/three.js/blob/r170/src/cameras/OrthographicCamera.js) keeps fixed-view scale constant across depth. [OrbitControls](https://github.com/mrdoob/three.js/blob/r170/examples/jsm/controls/OrbitControls.js) can supply pan/zoom or a separate orbit inspection; it must not rotate the fixed views or write the game camera.
- [SkeletonUtils.clone](https://github.com/mrdoob/three.js/blob/r170/examples/jsm/utils/SkeletonUtils.js) isolates skinned ghost poses and the two actors when they share a model. Give ghosts separate translucent materials; don't tint the live wrestler or mutate shared assets. A hand target goes through the same poser used in a match, not a second Three.js IK solver.

#619 supplies spatial controls and overlays. #617 supplies posed men, resolved anchors, reach and clipping diagnostics. #620 owns timeline, history integration, versions and saving; #618 owns loading/importing the format. If the poser cannot report an anchor or solve a constraint, show it as unavailable, not a successful edit. This document does not implement or release any of them.

## Checks when #617 is ready

- Choose two different builds. Adjust one wrist on the hit; scrub away and back, change cameras, then save and reload. Check the same target, elbow bend and impact time. The miss and block must be unchanged.
- With two feet planted and one hand gripping the opponent, move the hips, then move the opponent. Both feet hold their mat points; the hand follows the same point on the opponent. Try an unreachable grip: the warning remains visible and the men do not teleport.
- Correct the lift key in a short blend window. Verify the centre, halfway and boundary offsets; impact, contact transitions and hold release stay put. Undo restores the exact prior move data; redo restores the edited data.
- Preview the same move on medium/medium and small/huge. Make a pairing-only edit, then switch back: base data and other pairings stay untouched. Inspect a rope target, held prop and clipping warning in all fixed views and the game camera before calling the controls usable.
