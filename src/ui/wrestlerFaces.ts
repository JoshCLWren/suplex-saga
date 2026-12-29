// Pictures of the 3D characters, and the grid the player picks theirs from.
import { OPEN_POOL } from '../data/openPool';

// the sheets hold the whole catalogue set, 8 across and 6 down
const COLS = 8;
const ROWS = 6;

/** Shows this character in a box shaped 3:5. */
export function paintFace(box: HTMLElement, cell: number): void {
  const at = cell % (COLS * ROWS);
  box.style.backgroundImage = `url(assets/3d/faces/sheet${Math.floor(cell / (COLS * ROWS))}.webp)`;
  box.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
  box.style.backgroundPosition = `${((at % COLS) / (COLS - 1)) * 100}% ${(Math.floor(at / COLS) / (ROWS - 1)) * 100}%`;
}

/** Everyone, by name. A tap picks and closes. */
export function openFacePicker(root: HTMLElement, onPick: (id: string) => void): void {
  const sheet = document.createElement('div');
  sheet.className = 'face-picker';
  sheet.innerHTML = `
    <div class="face-bar"><input aria-label="Find a name" placeholder="Find a name" autocomplete="off" />
    <button class="btn-retro" data-c="back">BACK</button></div>
    <div class="face-grid"></div>`;
  const grid = sheet.querySelector<HTMLElement>('.face-grid')!;
  // pictures are painted only as they scroll into view
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const box = entry.target as HTMLElement;
        paintFace(box, Number(box.dataset.cell));
        seen.unobserve(box);
      }
    },
    { root: grid, rootMargin: '300px' }
  );
  const close = () => {
    seen.disconnect();
    sheet.remove();
  };
  const tiles = OPEN_POOL.map(([id, name, cell]) => {
    const tile = document.createElement('button');
    tile.className = 'face-tile';
    const picture = document.createElement('span');
    picture.className = 'face';
    picture.dataset.cell = String(cell);
    const label = document.createElement('span');
    label.textContent = name;
    tile.append(picture, label);
    tile.addEventListener('click', () => {
      close();
      onPick(id);
    });
    grid.append(tile);
    seen.observe(picture);
    return { tile, name: name.toLowerCase() };
  });
  sheet.querySelector('input')!.addEventListener('input', (e) => {
    const wanted = (e.target as HTMLInputElement).value.trim().toLowerCase();
    for (const { tile, name } of tiles) tile.hidden = !name.includes(wanted);
  });
  sheet.querySelector('[data-c="back"]')!.addEventListener('click', close);
  root.append(sheet);
}

/** Draws the character onto a canvas: all of them at zoom 1, head and shoulders when zoomed in. */
export function drawModelPicture(ctx: CanvasRenderingContext2D, model: string, zoom: number): void {
  const cell = OPEN_POOL.find(([id]) => id === model)?.[2];
  if (cell === undefined) return;
  const at = cell % (COLS * ROWS);
  const picture = new Image();
  picture.onload = () => {
    const width = picture.width / COLS;
    const height = picture.height / ROWS;
    const { canvas } = ctx;
    const scale = Math.min(canvas.width / width, canvas.height / height) * zoom;
    const x = (canvas.width - width * scale) / 2;
    const y = zoom > 1 ? -height * 0.06 * scale : (canvas.height - height * scale) / 2;
    ctx.drawImage(
      picture,
      (at % COLS) * width,
      Math.floor(at / COLS) * height,
      width,
      height,
      x,
      y,
      width * scale,
      height * scale
    );
  };
  picture.src = `assets/3d/faces/sheet${Math.floor(cell / (COLS * ROWS))}.webp`;
}
