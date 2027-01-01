// Suspend one bout when the 3D context is unavailable. A lost context may
// silently draw nothing, so neither move clocks nor turn timers can advance.
interface GraphicsBout {
  phase: string;
  time: { paused: boolean };
  tweens: { paused: boolean };
  emitSnapshot(): void;
}

export class BattleGraphicsGate {
  private saved?: { time: boolean; tweens: boolean; since: number };

  constructor(private readonly onResume?: (unavailableMs: number) => void) {}

  get waiting(): boolean {
    return this.saved !== undefined;
  }

  sync(bout: GraphicsBout, available: boolean): boolean {
    if (bout.phase === 'victory' || bout.phase === 'defeat') return true;
    if (available && this.saved) {
      const unavailableMs = performance.now() - this.saved.since;
      this.clear(bout);
      this.onResume?.(unavailableMs);
      bout.emitSnapshot();
    } else if (!available && !this.saved) {
      this.saved = { time: bout.time.paused, tweens: bout.tweens.paused, since: performance.now() };
      bout.time.paused = true;
      bout.tweens.paused = true;
      bout.emitSnapshot();
    }
    return available;
  }

  // Scene shutdown must not leave the next bout paused or retain its old timers.
  clear(bout: GraphicsBout): void {
    if (!this.saved) return;
    bout.time.paused = this.saved.time;
    bout.tweens.paused = this.saved.tweens;
    this.saved = undefined;
  }
}
