# Editor geometry for size pairings

A move's authored coordinates are in reference metres. The poser converts both men into actual ring space. A mixed `corner`/ `start` interpolation depends on the pair's average horizontal spread and each actor's height. The added step must therefore account for that combination, even if neither neighbouring pose has an explicit size override.

When editing, the selected size class of each loaded wrestler uses that wrestler's measured scale, including a manually corrected class. If one actor's class is not loaded, the editor estimates it using the representative height for its existing band: small 1.60 m, medium 1.80 m, huge 2.10 m. The same policy applies to rotation, key insertion and presets. These are estimates, not roster measurements.

Insertion checks every size pairing and creates an override when its new local coordinates differ from the common pose. A quick pose with “This size pairing only” selected uses the actual posed pair. A common quick pose uses each pairing's prior anchor and facing; for an unloaded actor class it uses the canonical reference bind anatomy scaled to that class rather than the currently loaded man's limb dimensions. It does not touch the other actor's overrides. The presets deliberately reset the selected actor's own limb targets as before.

The editor cannot know an unloaded wrestler's actual proportions or recover them from points authored in a single override. Load that wrestler and choose the matching pairing to refine the preset, especially corner positions and contact reach. Equivalent poses in different actual models may need additional authored corrections.
