import { list, matches, number, object, oneOf, problemsIn, text, type Infer } from './moveFile/schema';

const id = text('OpenGame model identity, separate from the wrestler slots', '^[a-z0-9]+(?:-[a-z0-9]+)*$');
const pixels = (description: string) => number(description, { min: 1, max: 4096 });
const roleTags = [
  'manager',
  'heel-mouthpiece',
  'corporate-fixer',
  'police',
  'security',
  'grocer',
  'coach',
  'trainer',
  'fan',
] as const;
export const npcRolesSpec = object('Assigned non-fighters and inactive NPC candidates', {
  format: oneOf('NPC role asset version', ['npc-roles.v1']),
  referee: object('The active first-gym official; not a fighter', {
    id,
    name: text('Display name'),
    role: oneOf('Active role', ['referee']),
    model: text('Full-source GLB', '^assets/3d/source-quality/[a-z0-9-]+\\.[a-f0-9]{8}\\.glb$'),
    atlas: object('Generated actual model gesture atlas', {
      sheet: text(
        'Content-addressed official atlas',
        '^assets/3d/source-quality/[a-z0-9-]+\\.[a-f0-9]{8}\\.referee-[a-f0-9]{8}\\.png$'
      ),
      texture: text('Phaser texture key, including atlas content hash', '^referee_[a-z0-9_]+_[a-f0-9]{8}$'),
      cell: pixels('Square cell dimension in pixels'),
      columns: number('Atlas columns', { min: 1, max: 8 }),
      rows: number('Atlas rows', { min: 1, max: 8 }),
      feetY: pixels('Foot anchor within the cell'),
      standingPx: pixels('Standing pose height in atlas pixels'),
      pixelsPerMetre: pixels('Actual model calibration; not nominal wrestler height'),
    }),
  }),
  candidates: list(
    'Inactive future NPC role candidates, no game assets or fetches',
    object('Candidate', {
      id,
      name: text('Display name'),
      roleTags: list('Role suitability tags, not enabled gameplay capabilities', oneOf('Suitability', roleTags)),
      sourcePreview: text(
        'Existing OpenGame reference thumbnail, not fetched by the game',
        '^https://characters\\.opengame\\.io/i/[a-z0-9-]+/t-front\\.[a-f0-9]+\\.480\\.webp\\?via=api$'
      ),
    })
  ),
});
export type NpcRoles = Infer<typeof npcRolesSpec>;
export type NpcRoleRead = { ok: true; roles: NpcRoles } | { ok: false; problems: string[] };

export function readNpcRoles(value: unknown): NpcRoleRead {
  if (!matches(npcRolesSpec, value)) return { ok: false, problems: problemsIn(npcRolesSpec.spec, value, 'npcs') };
  const { referee, candidates } = value;
  const problems: string[] = [];
  const need = (valid: boolean, message: string) => {
    if (!valid) problems.push('npcs.' + message);
  };
  const { atlas } = referee;
  need(
    [atlas.cell, atlas.columns, atlas.rows, atlas.feetY, atlas.standingPx].every(Number.isInteger),
    'referee.atlas: cell, grid and anchors must be integer pixels.'
  );
  need(
    atlas.columns * atlas.rows === 24,
    'referee.atlas: eight official gestures plus sixteen sampled motion frames required.'
  );
  need(
    atlas.standingPx <= atlas.feetY && atlas.feetY <= atlas.cell,
    'referee.atlas: standing pose and foot anchor must fit the cell.'
  );
  need(
    referee.model.startsWith('assets/3d/source-quality/' + referee.id + '.'),
    'referee.model: ID must match source model identity.'
  );
  need(
    atlas.sheet.startsWith(referee.model.slice(0, -4) + '.referee-'),
    'referee.atlas.sheet: source model version must match GLB.'
  );
  const atlasHash = atlas.sheet.slice(-12, -4);
  need(atlas.texture.endsWith('_' + atlasHash), 'referee.atlas.texture: must carry atlas content hash.');
  const ids = [referee.id, ...candidates.map((c) => c.id)];
  need(new Set(ids).size === ids.length, 'role model IDs must be unique.');
  for (const c of candidates) {
    need(
      c.roleTags.length > 0 && new Set(c.roleTags).size === c.roleTags.length,
      'candidates.' + c.id + ': nonempty unique role tags required.'
    );
    need(
      c.sourcePreview.startsWith('https://characters.opengame.io/i/' + c.id + '/'),
      'candidates.' + c.id + ': preview must match model identity.'
    );
  }
  return problems.length ? { ok: false, problems } : { ok: true, roles: value };
}
