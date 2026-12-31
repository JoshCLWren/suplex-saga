# Move-tree editor inspection

The **Files / steps → Move trees** dialog checks a local `move-tree/1` JSON and
optionally selected `move-library/1` files with the same compiler as the CLI.
No model rendering is needed for this structure check. Inspect inherited poses,
segment references, outcome source entries and time-stamped resolved keys before
changing the open editor document. The report does **not** certify physical fit.

Check this with `move-trees/examples/camel_clutch.tree.json` and
`move-trees/examples/camel_clutch.library.json`. The shared prefix and inherited
poses expand to the exact current Camel Clutch playback: six hit keys, three miss
keys and four blocked keys. Loading the tree without its library identifies the
missing reference and leaves the open move alone. An existing ID cannot be used
as the new draft ID. The **Open editable draft** action creates a detached Draft
on an unused ID; all ordinary pose, Undo, local history and JSON export controls
continue to work. The tree source and the libraries are not changed. This is an
opt-in authoring preview, not automatic migration or a change to game playback.

## Browser evidence

Local hosted-style `/editor/` built with `stageFileEditor`, actual Kojiro Sakamoto
and Tane Whakatau roster models, pinned Three 0.170.0 modules served locally in
headless Chromium. Each verified size opened and closed the dialog, rejected a
missing dependency without changing the exact bundled Body Slam, validated the
split-file Camel Clutch, rejected a duplicate ID, exported the detached Draft,
then dragged the attacker's hips and checked that Undo and a genuine reload
restored the exact resolved Draft JSON. No JS errors or failed HTTP responses in
completed runs. See the [browser receipts](browser.json) and screenshots.

Compiler checkpoint `758a05c1`: 1,197 tests / 215 suites, TypeScript, lint and
400-line source limits passed. New editor adapter coverage checks exact compiled
semantics, external libraries, precise structural errors, and detached copies.

## Next integration without flattening

- Have the compiler emit a source trace from each resolved outcome key to its
  explicit timeline entry, segment inclusion, named pose and inherited field;
  include stable IDs and source library identity. Do not reimplement expansion
  in the editor to recover that provenance.
- When editing a traced key, make the scope explicit: change the shared named
  pose, or make an override for this one outcome/segment use. Use typed atomic
  replacements, preserve unrelated overrides and source references, and present
  the affected keys before committing. Keep tree and library history separately
  from resolved playback exports; never silently replace a tree with flat poses.
- Import physical reports only against the exact resolved move digest and report
  model IDs/sizes. Expose outcome, key/time, role/body region, tolerance and
  evidence kind. Separate sampled failure, estimate and unverified coverage from
  the structural pass. Transition suggestions similarly distinguish direct seam,
  bounded bridge and need for another segment; a suggestion is not a verified fit.
