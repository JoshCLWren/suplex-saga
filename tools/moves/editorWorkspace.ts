/** Native disclosure menus keep advanced actions accessible without consuming view height. */
export function workspaceControls() {
  const menus = [...document.querySelectorAll<HTMLDetailsElement>('.workspace-menu')];
  const close = (except?: HTMLDetailsElement) => {
    for (const menu of menus) if (menu !== except) menu.open = false;
  };
  for (const menu of menus)
    menu.addEventListener('toggle', () => {
      if (menu.open) close(menu);
    });
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target instanceof Node)) return;
    const target = e.target;
    if (!menus.some((m) => m.contains(target))) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const active = menus.find((m) => m.open);
    if (!active) return;
    active.open = false;
    active.querySelector('summary')?.focus();
  });
  const clip = document.getElementById('clip-summary'),
    clipIndicator = document.getElementById('clip-indicator');
  const ghosts = document.getElementById('stage-ghosts'),
    ring = document.getElementById('stage-ring');
  if (clip && clipIndicator) {
    const show = () => {
      const message = clip.textContent ?? '';
      const count = message.match(/^(\d+) overlaps/);
      const ghostOn = ghosts instanceof HTMLSelectElement && ghosts.value !== 'none';
      const ringOff = ring instanceof HTMLInputElement && !ring.checked;
      const badge =
        (count ? count[1] : message === 'Clipping hidden' ? 'off' : '0') +
        (ghostOn ? ' G' : '') +
        (ringOff ? ' R' : '');
      if (clipIndicator.textContent !== badge) clipIndicator.textContent = badge;
      clipIndicator.title = message + (ghostOn ? ' · Ghosts on' : '') + (ringOff ? ' · Ring hidden' : '');
    };
    new MutationObserver(show).observe(clip, { childList: true, characterData: true, subtree: true });
    ghosts?.addEventListener('change', show);
    ring?.addEventListener('change', show);
    show();
  }
  const before = document.getElementById('blend-before'),
    after = document.getElementById('blend-after'),
    indicator = document.getElementById('blend-indicator');
  if (before instanceof HTMLInputElement && after instanceof HTMLInputElement && indicator) {
    const show = () => {
      indicator.textContent =
        Number(before.value) || Number(after.value) ? '· blend ' + before.value + '/' + after.value + 's' : '';
    };
    before.addEventListener('input', show);
    after.addEventListener('input', show);
    show();
  }
}
