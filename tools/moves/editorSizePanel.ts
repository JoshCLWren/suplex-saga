import { OPEN_FIGHTER_POOL } from '../../src/data/openPool';
import type { Men } from '../../src/scenes/three/fromFile/pose';
import { SIZES } from '../../src/data/moveFile/move';
import type { Size } from '../../src/data/moveFile/sample';
import type { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { measuredSize } from '../../src/scenes/three/fromFile/modelFit';

/** Corrections are tied to the selected roster model, not the attacker/defender slot. */
function sizePanel(roster: HTMLSelectElement, changed: () => void, cache: Map<string, Size | null>) {
  const picker = document.createElement('select');
  picker.setAttribute('aria-label', roster.id + ' size correction');
  picker.add(new Option('Auto size', ''));
  for (const size of SIZES) picker.add(new Option(size, size));
  const sizes = document.getElementById('size-controls');
  if (sizes) {
    const label = document.createElement('label');
    label.append(roster.id === 'attacker' ? 'Attacker size' : 'Defender size', picker);
    sizes.append(label);
  } else roster.closest('label')?.after(picker);
  const key = () => 'suplex-editor.size.' + roster.value;
  const read = (): Size | undefined => {
    try {
      const saved = localStorage.getItem(key());
      return SIZES.find((size) => size === saved);
    } catch {
      return undefined;
    }
  };

  picker.onchange = () => {
    const size = SIZES.find((s) => s === picker.value);
    cache.set(key(), size ?? null);
    try {
      if (size) localStorage.setItem(key(), size);
      else localStorage.removeItem(key());
    } catch {
      /* private page without storage */
    }
    changed();
  };
  return (man: Skeleton): Size => {
    const auto = measuredSize(man);
    const id = key();
    if (!cache.has(id)) cache.set(id, read() ?? null);
    const corrected = cache.get(id);
    if (picker.options[0].textContent !== 'Auto: ' + auto) picker.options[0].textContent = 'Auto: ' + auto;
    if (picker.value !== (corrected ?? '')) picker.value = corrected ?? '';
    return corrected ?? auto;
  };
}

export function sizePanels(
  a: HTMLSelectElement,
  d: HTMLSelectElement,
  getMen: () => Men | undefined,
  changed: () => void
) {
  const cache = new Map<string, Size | null>();
  const sizeA = sizePanel(a, changed, cache),
    sizeD = sizePanel(d, changed, cache);
  const pairing = document.getElementById('pairing');
  const label = document.getElementById('pairing-indicator');
  const current = (): [Size, Size] => {
    const men = getMen();
    const sizes: [Size, Size] = men ? [sizeA(men.attacker), sizeD(men.defender)] : ['medium', 'medium'];
    if (label && pairing instanceof HTMLInputElement) {
      label.textContent = pairing.checked ? '(' + sizes.join('/') + ')' : '';
      label.title = 'Selected size pair: ' + sizes.join(' / ');
    }
    return sizes;
  };
  pairing?.addEventListener('change', current);
  return current;
}

export function fillRoster(a: HTMLSelectElement, d: HTMLSelectElement) {
  for (const row of OPEN_FIGHTER_POOL) {
    const [id, name] = row;
    if (typeof id === 'string' && typeof name === 'string') {
      a.add(new Option(name, id));
      d.add(new Option(name, id));
    }
  }
  d.selectedIndex = 1;
}
