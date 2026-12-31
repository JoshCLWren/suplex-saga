// Pictures of the 3D characters, and the grid the player picks theirs from.
import { OPEN_POOL, OPEN_FIGHTER_POOL, type PoolRow } from '../data/openPool';
import { sourceQualityPortrait } from '../data/sourceQualityModels';

// the sheets hold the whole catalogue set, 8 across and 6 down
const COLS = 8;
const ROWS = 6;

const loadedSheets = new Map<string, Promise<void>>();

function loadSheet(src: string): Promise<void> {
  let loaded = loadedSheets.get(src);
  if (!loaded) {
    loaded = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve();
      image.onerror = () => resolve();
      image.src = src;
    });
    loadedSheets.set(src, loaded);
  }
  return loaded;
}

/** Shows this character in a box shaped 3:5. */
export function paintFace(box: HTMLElement, cell: number): void {
  const at = cell % (COLS * ROWS);
  const full = sourceQualityPortrait(cell);
  const src = full ?? `assets/3d/faces/sheet${Math.floor(cell / (COLS * ROWS))}.webp`;
  box.style.backgroundImage = `url(${src})`;
  box.style.backgroundSize = full ? '100% 100%' : `${COLS * 100}% ${ROWS * 100}%`;
  box.style.backgroundPosition = full
    ? 'center'
    : `${((at % COLS) / (COLS - 1)) * 100}% ${(Math.floor(at / COLS) / (ROWS - 1)) * 100}%`;
  box.classList.remove('painted');
  void loadSheet(src).then(() => {
    if (box.style.backgroundImage.includes(src)) box.classList.add('painted');
  });
}

/** Everyone remains browseable and searchable; only the current page mounts picture tiles. */
const PAGE_SIZE = 48;
export function openFacePicker(
  root: HTMLElement,
  onPick: (id: string) => void,
  trigger?: HTMLElement,
  choices: readonly PoolRow[] = OPEN_FIGHTER_POOL
): void {
  if (root.querySelector('.face-picker')) return;
  const returnFocus = trigger ?? document.activeElement;
  const sheet = document.createElement('dialog');
  sheet.className = 'face-picker';
  sheet.setAttribute('aria-label', 'Choose wrestler');
  sheet.innerHTML = `
    <div class="face-bar"><input type="search" aria-label="Find a name" placeholder="Find a name" autocomplete="off" />
    <button type="button" class="btn-retro" data-c="back">BACK</button></div>
    <div class="face-browse"><p role="status" aria-live="polite"></p>
    <div class="face-pages"><button type="button" class="btn-retro" data-c="prev">Previous</button>
    <button type="button" class="btn-retro" data-c="next">Next</button></div></div>
    <div class="face-grid"></div>`;
  const grid = sheet.querySelector<HTMLElement>('.face-grid')!;
  const search = sheet.querySelector('input')!;
  const status = sheet.querySelector<HTMLElement>('[role=status]')!;
  const back = sheet.querySelector<HTMLButtonElement>('[data-c=back]')!;
  const previous = sheet.querySelector<HTMLButtonElement>('[data-c=prev]')!;
  const next = sheet.querySelector<HTMLButtonElement>('[data-c=next]')!;
  // Pictures are painted only as the mounted page scrolls into view.
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) continue;
        const box = entry.target;
        paintFace(box, Number(box.dataset.cell));
        seen.unobserve(box);
      }
    },
    { root: grid, rootMargin: '300px' }
  );
  const close = () => {
    seen.disconnect();
    sheet.close();
    sheet.remove();
    if (returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
  };
  let page = 0;
  function draw() {
    const wanted = search.value.trim().toLowerCase();
    const matches = choices.filter(([, name]) => name.toLowerCase().includes(wanted));
    const pages = Math.ceil(matches.length / PAGE_SIZE);
    page = Math.min(page, Math.max(0, pages - 1));
    const from = page * PAGE_SIZE;
    const to = Math.min(from + PAGE_SIZE, matches.length);
    seen.disconnect();
    grid.replaceChildren();
    for (const [id, name, cell] of matches.slice(from, to)) {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'face-tile';
      tile.dataset.modelId = id;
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
    }
    grid.scrollTop = 0;
    status.textContent = matches.length
      ? `Showing ${from + 1}–${to} of ${matches.length} ${matches.length === 1 ? 'wrestler' : 'wrestlers'} · Page ${page + 1}/${pages}`
      : 'No wrestlers found. Try another name.';
    previous.disabled = page === 0;
    next.disabled = page + 1 >= pages;
  }
  search.addEventListener('input', () => {
    page = 0;
    draw();
  });
  previous.addEventListener('click', () => {
    page--;
    draw();
    if (previous.disabled) next.focus();
  });
  next.addEventListener('click', () => {
    page++;
    draw();
    if (next.disabled) previous.focus();
  });
  back.addEventListener('click', close);
  sheet.addEventListener('keydown', (event) => {
    // Keep the title-screen shortcut out of search and native button activation.
    event.stopPropagation();
    if (event.key !== 'Escape') return;
    event.preventDefault();
    close();
  });
  sheet.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  // On touch/phone layouts focus a button, not a text field that summons the soft keyboard.
  const desktop = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 900px)').matches;
  (desktop ? search : back).autofocus = true;
  root.append(sheet);
  draw();
  sheet.showModal();
}

/** Draws the character onto a canvas: all of them at zoom 1, head and shoulders when zoomed in. */
export function drawModelPicture(ctx: CanvasRenderingContext2D, model: string, zoom: number): void {
  const cell = OPEN_POOL.find(([id]) => id === model)?.[2];
  if (cell === undefined) return;
  const at = cell % (COLS * ROWS);
  const full = sourceQualityPortrait(cell);
  const picture = new Image();
  picture.onload = () => {
    const width = picture.width / (full ? 1 : COLS);
    const height = picture.height / (full ? 1 : ROWS);
    const { canvas } = ctx;
    const scale = Math.min(canvas.width / width, canvas.height / height) * zoom;
    const x = (canvas.width - width * scale) / 2;
    const y = zoom > 1 ? -height * 0.06 * scale : (canvas.height - height * scale) / 2;
    ctx.drawImage(
      picture,
      full ? 0 : (at % COLS) * width,
      full ? 0 : Math.floor(at / COLS) * height,
      width,
      height,
      x,
      y,
      width * scale,
      height * scale
    );
  };
  picture.src = full ?? `assets/3d/faces/sheet${Math.floor(cell / (COLS * ROWS))}.webp`;
}
