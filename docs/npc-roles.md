# NPC role assignments

`npcs/roles.json` is the canonical role catalogue for the current playable gym. The data describes which source model is the official and which proposed OpenGame identities are reserved for civilian/NPC roles. It is **not** a fighter catalogue or a new playable shop/manager/police feature.

```sh
pnpm npc:check
pnpm npc:check --schema > npcs/roles.schema.json
```

The existing shared validator checks unique role identities, candidate links/tags, source and atlas versions, eight referee gestures and valid cell anchors. A new approved referee can be configured through the data; use the existing `node tools/roster/referee.mjs` generator and visually verify all eight real source-model projections and actual match counts before updating the content-versioned sheet and texture. The live game loads only the native-3D-derived official atlas when beginning a bout. It does not load the referee GLB at title or download candidate thumbnails/models.

- Active official: Darius Mistry, exact same full-source GLB, eight already reviewed gesture cells, texture key, foot anchor, calibration and render path as before this refactor. The actual atlas and model bytes are unchanged.
- Inactive candidates: Vivienne Laurent / Julian Ashworth (manager), Abena Mensah (police/security), Declan Doyle (grocer), Kojiro Takeda (coach/trainer). These are role suitability suggestions from the approved [historical shortlist](evidence/source-roster-605/npc-candidates.json), not assignments to dormant roles or a gameplay capability grant. NPCs may be men or women. None is a selectable wrestler, random wrestler draw, editor wrestler-cast option or legal gym opponent, even if their model is added to the packed asset index in future.
- The packed asset order and lookup catalogue are immutable asset identities, not player eligibility. No existing fighter is removed or renamed. Current active gym and save behavior remain unchanged.

The ordinary first gym is a lobby plus native singles wrestling. It has no reachable manager hiring, trainer, shop, fan or police gameplay flow. Do not import five unused heavy models or show an invented actor just to fill a role; activate each only with its actual purpose and source-quality rendering. Dormant map combat and immunity are tracked separately (#171/#172).

This slice preserves exact source/model/atlas/position values, current eligibility lists and old saves; tests cover malformed config, actual direct booking rejection, exact referee assets and lazy loader. It is a parity/refactor, not a new browser visual claim. The previous actual [referee count proof](evidence/darius-referee-608.md) remains applicable to the unchanged asset.
