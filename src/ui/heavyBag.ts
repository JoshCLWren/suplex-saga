import { POSE } from '../systems/paperDoll';
import { renderWrestlerPreviewCanvas } from '../systems/characterRenderer';
import { bagDistance, bagIsReady, punchBag, startBag, tickBag, type BagEvent, type BagSpot, type BagState, type Hand } from '../systems/heavyBag';
import { sound } from '../systems/audio';
import type { WrestlerAppearance } from '../types';

export const BAG_CANVAS = { w: 480, h: 300 } as const;
const FLOOR = 288;
const MAN = { w: 236, h: 256, x: 128 } as const;
const SPOTTER_X = 404;
/** Where the bag hangs from, and how far it swings, in radians. */
const HANG = { x: 246, y: -46, reach: 0.42, scale: 1.45 } as const;
/** The bag and chains inside the painted prop, without its stand. */
const BAG_CUT = { x: 101, y: 34, w: 55, h: 168, chainTop: 48, chainLeft: 17, chainRight: 38 } as const;
const POSE_MS = 230;
const WORDS_MS = 750;

const SAYS: Partial<Record<BagEvent, string>> = { clean: '', air: 'Wait for it!', wrong_hand: 'Other hand!', bagged: 'Hit it before it hits you!', saved: 'Breathe! I got you!', gassed: 'He is done!', done: "That's it!" };

export interface BagResult {
  landed: number;
  target: number;
  gassed: boolean;
}

/** Draws your man on the bag with his spotter behind it, and runs the set. */
export class HeavyBagGame {
  private state: BagState;
  private frames = new Map<string, HTMLCanvasElement>();
  private pose: number = POSE.IDLE;
  private poseUntil = 0;
  private words = '';
  private wordsUntil = 0;
  private endsAt = 0;
  private last = performance.now();
  private raf = 0;
  private bag = new Image();
  private floor = new Image();

  constructor(
    level: number,
    private spot: BagSpot,
    private man: WrestlerAppearance,
    private spotter: WrestlerAppearance | null,
    private onEnd: (r: BagResult) => void
  ) {
    this.state = startBag(level, spot);
    this.bag.src = 'assets/sprites/prop_heavy_bag.png';
    this.floor.src = 'assets/backgrounds/dojo_floor.webp';
    this.raf = requestAnimationFrame(this.frame);
  }

  punch(hand: Hand): void {
    if (this.endsAt) return;
    this.strike(hand === 'left' ? POSE.STRIKE : POSE.HOOK);
    this.happened(punchBag(this.state, hand));
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  private strike(pose: number): void {
    this.pose = pose;
    this.poseUntil = performance.now() + POSE_MS;
  }

  private happened(e: BagEvent | null): void {
    if (!e) return;
    const now = performance.now();
    if (e === 'clean' || e === 'done') sound.playSfx('sfx_hit', { rate: 0.94 + Math.random() * 0.16 });
    else sound.playSfx('sfx_timing_miss', { volume: 0.5 });
    if (e === 'bagged' || e === 'saved') this.strike(POSE.HURT);
    if (e === 'gassed') this.pose = POSE.EXHAUSTED;
    if (e === 'done') this.pose = POSE.TAUNT;
    if (e === 'gassed' || e === 'done') {
      this.poseUntil = Infinity;
      this.endsAt = now + 1100;
    }
    this.words = SAYS[e] ?? '';
    this.wordsUntil = this.words ? now + WORDS_MS : 0;
  }

  private frame = (now: number): void => {
    const dt = Math.min(now - this.last, 50) / 1000;
    this.last = now;
    if (!this.endsAt) this.happened(tickBag(this.state, dt));
    if (now > this.poseUntil) this.pose = POSE.IDLE;
    this.draw(now);
    if (this.endsAt && now > this.endsAt) {
      this.onEnd({ landed: this.state.landed, target: this.state.target, gassed: this.state.landed < this.state.target });
      return;
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  private figure(who: 'man' | 'spotter', pose: number): HTMLCanvasElement {
    const key = `${who}${pose}`;
    let c = this.frames.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = MAN.w * 2;
      c.height = MAN.h * 2;
      renderWrestlerPreviewCanvas(c, who === 'man' ? this.man : this.spotter!, pose);
      this.frames.set(key, c);
    }
    return c;
  }

  private draw(now: number): void {
    const s = this.state;
    const ready = !this.endsAt && bagIsReady(s);
    for (const hand of ['left', 'right'] as const) {
      const btn = document.getElementById(`btn-punch-${hand}`);
      btn?.classList.toggle('called', !this.endsAt && s.hand === hand);
      btn?.classList.toggle('now', ready && s.hand === hand);
    }
    const count = document.getElementById('bag-count');
    if (count) count.textContent = `${s.landed} / ${s.target}`;
    const bar = document.getElementById('bag-o2-bar');
    if (bar) {
      bar.style.width = `${Math.round(s.breath)}%`;
      bar.classList.toggle('danger', s.breath < 30);
    }

    const canvas = document.getElementById('bag-canvas') as HTMLCanvasElement | null;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.setTransform(canvas.width / BAG_CANVAS.w, 0, 0, canvas.height / BAG_CANVAS.h, 0, 0);
    ctx.fillStyle = '#141b35';
    ctx.fillRect(0, 0, BAG_CANVAS.w, BAG_CANVAS.h);
    if (this.floor.complete && this.floor.naturalWidth) {
      ctx.globalAlpha = 0.45;
      ctx.drawImage(this.floor, 0, 0, BAG_CANVAS.w, BAG_CANVAS.h);
      ctx.globalAlpha = 1;
    }
    for (const x of this.spotter ? [MAN.x, SPOTTER_X] : [MAN.x]) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(x, FLOOR - 4, 52, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const away = this.endsAt ? 0 : bagDistance(s);
    if (this.spotter) {
      const happy = this.endsAt && s.landed >= s.target;
      ctx.save();
      ctx.translate(SPOTTER_X, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(this.figure('spotter', happy ? POSE.TAUNT : POSE.SPOT), -MAN.w / 2, FLOOR - MAN.h, MAN.w, MAN.h);
      ctx.restore();
    }
    this.drawBag(ctx, -away * HANG.reach, ready);
    const jolt = this.pose === POSE.HURT ? -10 : this.pose === POSE.IDLE ? Math.sin(now / 160) * 1.5 : 8;
    ctx.drawImage(this.figure('man', this.pose), MAN.x - MAN.w / 2 + jolt, FLOOR - MAN.h, MAN.w, MAN.h);

    // The spotter calls the next hand. On your own, only the buttons tell you.
    if (!this.spotter) return;
    const words = now < this.wordsUntil ? this.words : this.endsAt ? '' : `${s.hand.toUpperCase()}!`;
    if (words) this.balloon(ctx, words, SPOTTER_X);
  }

  private drawBag(ctx: CanvasRenderingContext2D, angle: number, ready: boolean): void {
    if (!this.bag.complete || !this.bag.naturalWidth) return;
    const { x, y, w, h, chainTop, chainLeft, chainRight } = BAG_CUT;
    ctx.save();
    ctx.translate(HANG.x, HANG.y);
    ctx.rotate(angle);
    ctx.scale(HANG.scale, HANG.scale);
    ctx.translate(-w / 2, 0);
    ctx.beginPath();
    ctx.moveTo(chainLeft, 0);
    ctx.lineTo(chainRight, 0);
    ctx.lineTo(w, chainTop);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.lineTo(0, chainTop);
    ctx.closePath();
    ctx.clip();
    if (ready) ctx.filter = 'brightness(1.5)';
    ctx.drawImage(this.bag, x, y, w, h, 0, 0, w, h);
    ctx.restore();
  }

  private balloon(ctx: CanvasRenderingContext2D, words: string, x: number): void {
    ctx.font = '700 17px Chakra Petch, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(words).width + 22;
    const cx = Math.min(BAG_CANVAS.w - w / 2 - 4, Math.max(w / 2 + 4, x));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, 6, w, 30, 9);
    ctx.moveTo(x - 7, 35);
    ctx.lineTo(x + 7, 35);
    ctx.lineTo(x, 44);
    ctx.fill();
    ctx.fillStyle = '#10172f';
    ctx.fillText(words, cx, 22);
  }
}
