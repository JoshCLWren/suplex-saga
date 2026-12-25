/** A manager from the painted sheet, head to waist, for menus. */
const SHEET_CELLS = 4;
const CELL = 384;
/** The part of a cell that shows him from the hat to the belt. */
const CROP = { x: 80, y: 40, size: 224 } as const;
const COLUMNS: Record<string, number> = { eddie_vane: 0, coach_kowal: 1, viper_vance: 2, glamour_gus: 3 };
/** Rows of the sheet. */
const ROWS = { stand: 0, offer: 1, shout: 2 } as const;

export function managerFaceHtml(id: string, name: string, pose: keyof typeof ROWS, size = 112): string {
  const k = size / CROP.size;
  const x = -((COLUMNS[id] ?? 0) * CELL + CROP.x) * k;
  const y = -(ROWS[pose] * CELL + CROP.y) * k;
  return `<div class="manager-face" role="img" aria-label="${name.replace(/"/g, '&quot;')}" style="width:${size}px;height:${size}px;flex:none;background:url('assets/sprites/doll/managers.webp') ${x}px ${y}px / ${SHEET_CELLS * CELL * k}px no-repeat"></div>`;
}
