import { describe, expect, it, vi } from 'vitest';
import { ALL_WRESTLER_LIST } from '../src/data/roster';

const playSfx = vi.hoisted(() => vi.fn());
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx } }));
vi.mock('../src/systems/characterRenderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/systems/characterRenderer')>()),
  ensureWrestlerTexture: () => {},
}));
vi.mock('../src/systems/relationships', () => ({ recordOverworldAssist: () => {} }));
vi.mock('../src/systems/gameState', () => ({ gameState: { data: { rosterIds: ['w_1'] } } }));
vi.mock('../src/scenes/battle/effects', () => ({
  flashDamage: () => {},
  say: () => Promise.resolve(),
  showFloatingText: () => {},
  spawnImpactBurst: () => {},
}));
vi.mock('../src/scenes/battle/posing', () => ({ applyUnitFacing: () => {}, setIdleExpression: () => {} }));
vi.mock('../src/scenes/battle/timing', () => ({
  tween: () => Promise.resolve(),
  wait: () => Promise.resolve(),
  walk: () => Promise.resolve(),
}));
vi.mock('../src/scenes/battle/falls', () => ({ addCrowdHype: () => {} }));
vi.mock('../src/scenes/battle/standing', () => ({ canBeHit: (u: { down: boolean; ko: boolean }) => !u.down && !u.ko }));

import { triggerCompetingStableAmbush, triggerFriendlyRunIn } from '../src/scenes/battle/runIn';

const [friend, enemy] = ALL_WRESTLER_LIST.map((w) => w.id);

function chainable() {
  const sprite: Record<string, unknown> = {};
  for (const name of ['setOrigin', 'setScale', 'setFlipX', 'setDepth', 'setFrame', 'setPosition', 'setAlpha']) {
    sprite[name] = () => sprite;
  }
  sprite.destroy = () => {};
  return sprite;
}

function bout() {
  const sprite = chainable();
  const man = (templateId: string) => ({
    templateId,
    down: false,
    ko: false,
    onApron: false,
    activeSlot: 0,
    visibleHeight: 100,
    homeX: 100,
    homeY: 200,
    maxHp: 100,
    hp: 100,
    stance: 'up',
    sprite,
  });
  const victim = man(enemy);
  return {
    phase: 'player_menu',
    logText: '',
    players: [man(friend)],
    rivals: [victim],
    match: {},
    scale: { width: 390 },
    add: { sprite: () => sprite },
    cameras: { main: { shake: () => {} } },
    stage: { focus: () => {} },
    emitSnapshot: () => {},
    startTurns: () => {},
  };
}

describe('run-ins do not ring the bell', () => {
  it('a rival stakeout ambush is silent of bells', async () => {
    triggerCompetingStableAmbush(bout() as never, {
      stableId: 's',
      stableName: 'S',
      wrestlerId: friend,
    });
    await Promise.resolve();
    expect(playSfx).not.toHaveBeenCalledWith('sfx_bell');
  });

  it('a friend running in is silent of bells', async () => {
    expect(
      triggerFriendlyRunIn(bout() as never, {
        stableId: 's',
        stableName: 'S',
        wrestlerId: friend,
      })
    ).toBe(true);
    await Promise.resolve();
    expect(playSfx).not.toHaveBeenCalledWith('sfx_bell');
  });
});
