import { describe, expect, test } from 'vitest';
import type Phaser from 'phaser';
import { StageCamera } from '../src/scenes/stage/camera';
import { nativeImpactZoom } from '../src/scenes/stage/impactZoom';

const slam = {
  clip: 800,
  impact: 800,
  landed: true,
  scene: { file: { sound: 'slam', impact: 800 } },
  o: { outcome: 'land' as const, impactDamage: 45 },
};

describe('native authored slam camera emphasis', () => {
  test('only a landed authored slam requests a damage-scaled, bounded contact push', () => {
    const strong = nativeImpactZoom(slam);
    expect(strong).toBeCloseTo(0.081);
    expect(nativeImpactZoom({ ...slam, o: { ...slam.o, impactDamage: 5 } })).toBeLessThan(0.002);
    expect(nativeImpactZoom({ ...slam, o: { ...slam.o, impactDamage: 500 } })).toBeCloseTo(0.1);
    expect(nativeImpactZoom({ ...slam, o: { ...slam.o, impactDamage: 0 } })).toBe(0);
    expect(nativeImpactZoom({ ...slam, landed: false })).toBe(0);
    expect(nativeImpactZoom({ ...slam, clip: 799 })).toBe(0);
    expect(nativeImpactZoom({ ...slam, scene: { file: { sound: 'hit', impact: 800 } } })).toBe(0);
    expect(nativeImpactZoom({ ...slam, scene: { file: { sound: 'slam' } } })).toBe(0);
    expect(nativeImpactZoom({ ...slam, o: { ...slam.o, outcome: 'dodge' } })).toBe(0);
    expect(nativeImpactZoom({ ...slam, o: { ...slam.o, outcome: 'block' } })).toBe(0);
    expect(nativeImpactZoom({ ...slam, o: { ...slam.o, keep: true } })).toBe(0);
    expect(nativeImpactZoom({ ...slam, o: { ...slam.o, reduceImpactMotion: true } })).toBe(0);
    expect(nativeImpactZoom({ ...slam, dive: {} as never })).toBe(0);
  });
  test('freeze keeps the exact cue emphasis and authored reaction decays monotonically to baseline', () => {
    const cue = nativeImpactZoom(slam);
    expect(nativeImpactZoom(slam)).toBe(cue);
    let prev = cue;
    for (let clip = 801; clip < 1000; clip++) {
      const z = nativeImpactZoom({ ...slam, clip });
      expect(z).toBeLessThanOrEqual(prev);
      expect(z).toBeGreaterThanOrEqual(0);
      prev = z;
    }
    expect(prev).toBe(0);
    expect(nativeImpactZoom({ ...slam, clip: 799 })).toBe(0);
  });
});

function camera(width: number, height: number, view: { top: number; bottom: number }) {
  const main = {
    width,
    height,
    zoom: 1,
    x: 0,
    y: 0,
    setZoom(z: number) {
      this.zoom = z;
    },
    setScroll(x: number, y: number) {
      this.x = x;
      this.y = y;
    },
  };
  const cam = new StageCamera({ cameras: { main } } as unknown as Phaser.Scene, () => 100);
  cam.view = { ...view, width };
  const screen = (x: number, y: number) => ({
    x: width / 2 + (x - main.x - width / 2) * main.zoom,
    y: height / 2 + (y - main.y - height / 2) * main.zoom,
  });
  const settle = () => {
    for (let i = 0; i < 60; i++) cam.update(16);
  };
  return { cam, main, screen, settle };
}

test('contact push only occurs when both full-pair fit axes permit it; edge and tall silhouette are protected', () => {
  const view = { top: 70, bottom: 500 };
  const shot = camera(1024, 600, view);
  const fitX = [400, 624] as const,
    fitY = [220, 350] as const;
  shot.cam.focus({ x: 512, y: 285, spread: 100, fitX, fitY });
  shot.settle();
  const base = shot.cam.zoom;
  shot.cam.focus({ x: 512, y: 285, spread: 100, fitX, fitY, impactZoom: 0.1 });
  shot.settle();
  expect(shot.cam.zoom).toBeGreaterThan(base);
  expect(shot.cam.zoom).toBeLessThanOrEqual(2.3);
  shot.cam.focus({ x: 512, y: 285, spread: 100, fitX, fitY: undefined, impactZoom: 0.1 });
  shot.settle();
  expect(shot.cam.zoom).toBeCloseTo(base, 2);

  const phone = camera(390, 844, { top: 180, bottom: 650 });
  const bounds = [30, 360] as const;
  const tall = [220, 615] as const;
  phone.cam.focus({ x: 195, y: 420, spread: 100, fitX: bounds, fitY: tall, impactZoom: 0.1 });
  for (let i = 0; i < 80; i++) {
    phone.cam.update(16);
    const a = phone.screen(bounds[0], tall[0]),
      b = phone.screen(bounds[1], tall[1]);
    expect(a.x).toBeGreaterThanOrEqual(390 * 0.03 - 0.01);
    expect(b.x).toBeLessThanOrEqual(390 * 0.97 + 0.01);
    expect(a.y).toBeGreaterThanOrEqual(180 + 470 * 0.03 - 0.01);
    expect(b.y).toBeLessThanOrEqual(650 - 470 * 0.03 + 0.01);
  }
});
