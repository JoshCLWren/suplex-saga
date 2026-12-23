/**
 * Movement stick for touch screens. It lives outside #ui-root because the HUD rebuilds its HTML
 * whenever something changes, which would drop the player's thumb mid-walk.
 */
const RADIUS = 52;
const DEAD_ZONE = 0.16;

export class Thumbstick {
  private readonly zone = document.createElement('div');
  private readonly base = document.createElement('div');
  private readonly knob = document.createElement('div');
  private pointerId: number | null = null;
  private originX = 0;
  private originY = 0;

  constructor(
    hud: HTMLElement,
    private readonly onMove: (x: number, y: number) => void
  ) {
    this.zone.id = 'thumb-zone';
    this.base.className = 'thumb-base';
    this.knob.className = 'thumb-knob';
    this.zone.setAttribute('aria-label', 'Movement stick');
    this.base.append(this.knob);
    this.zone.append(this.base);
    this.zone.hidden = true;
    hud.after(this.zone);

    this.zone.addEventListener('pointerdown', (e) => {
      if (this.pointerId !== null) return;
      e.preventDefault();
      this.pointerId = e.pointerId;
      this.zone.setPointerCapture(e.pointerId);
      // The stick jumps to the thumb, so there is no need to look for it
      this.originX = e.clientX;
      this.originY = e.clientY;
      const box = this.zone.getBoundingClientRect();
      this.base.style.left = `${e.clientX - box.left}px`;
      this.base.style.top = `${e.clientY - box.top}px`;
      this.base.classList.add('held');
      this.steer(e.clientX, e.clientY);
    });
    this.zone.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.pointerId) this.steer(e.clientX, e.clientY);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId === this.pointerId) this.release();
    };
    this.zone.addEventListener('pointerup', end);
    this.zone.addEventListener('pointercancel', end);
    this.zone.addEventListener('lostpointercapture', end);
    window.addEventListener('blur', () => this.release());

    // Shown exactly when the HUD has a place for it: hidden in menus and matches
    const sync = () => {
      const show = Boolean(hud.querySelector('.stick-slot'));
      if (!show && !this.zone.hidden) this.release();
      this.zone.hidden = !show;
    };
    new MutationObserver(sync).observe(hud, { childList: true });
    sync();
  }

  private steer(x: number, y: number): void {
    const dx = (x - this.originX) / RADIUS;
    const dy = (y - this.originY) / RADIUS;
    const len = Math.hypot(dx, dy);
    const k = len > 1 ? 1 / len : 1;
    this.knob.style.transform = `translate(-50%, -50%) translate(${dx * k * RADIUS}px, ${dy * k * RADIUS}px)`;
    if (len < DEAD_ZONE) this.onMove(0, 0);
    // Full speed well before the rim, so a small push is enough
    else this.onMove((dx / len) * Math.min(1, len * 1.5), (dy / len) * Math.min(1, len * 1.5));
  }

  private release(): void {
    if (this.pointerId === null) return;
    this.pointerId = null;
    this.base.classList.remove('held');
    this.base.removeAttribute('style');
    this.knob.removeAttribute('style');
    this.onMove(0, 0);
  }
}
