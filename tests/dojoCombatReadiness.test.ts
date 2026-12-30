import { beforeEach, describe, expect, it, vi } from 'vitest';

const framesReady = vi.hoisted(() => vi.fn((_key: string, _poses: number[]) => true));
const sheetComplete = vi.hoisted(() => vi.fn((_key: string) => true));
const sayMock = vi.hoisted(() => vi.fn());

vi.mock('phaser', () => ({
  default: {
    Geom: { Rectangle: Object.assign(class {}, { Contains: () => true }) },
    Math: {
      Clamp: (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)),
      Distance: { Between: (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by) },
    },
  },
}));
vi.mock('../src/systems/characterRenderer', () => ({
  wrestlerFramesReady: framesReady,
  wrestlerSheetComplete: sheetComplete,
}));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));
vi.mock('../src/systems/brawl', () => ({
  fightsAllowed: () => true,
  recordBlow: vi.fn(() => ({ sameStable: false })),
  npcBlowDamage: vi.fn(() => 10),
  BRAWL: { stablemateGetsBack: 1, counterSeconds: 0, staggerSeconds: 1, bracedSeconds: 1, swingSeconds: 0.22 },
}));
vi.mock('../src/systems/injuries', () => ({ injuryStrength: () => 1 }));
vi.mock('../src/systems/relationships', () => ({ recordOverworldAssist: vi.fn() }));
vi.mock('../src/systems/worldSimulation', () => ({ evaluateNpcDecision: () => ({ willing: true }) }));
vi.mock('../src/systems/gameState', () => {
  const states: Record<string, { id: string; hp: number; injuries: string[]; strike: number }> = {};
  const stateFor = (id: string) => (states[id] ??= { id, hp: 100, injuries: [], strike: id === 'lead' ? 40 : 30 });
  return {
    gameState: {
      screen: 'playing',
      data: { champion: false, protectionMatches: 0, rosterIds: ['lead'], wrestlers: states },
      getEquippedWeapon: vi.fn(() => null),
      getLeadWrestler: vi.fn(() => stateFor('lead')),
      getWrestler: vi.fn((id: string) => stateFor(id)),
      adjustMorality: vi.fn(),
      consumeWeaponUse: vi.fn(() => ({ broken: false })),
      setWrestlerEquippedWeapon: vi.fn(),
    },
  };
});
vi.mock('../src/data/roster', () => ({ WRESTLER_TEMPLATES: {}, WEAPON_CATALOG: {} }));
vi.mock('../src/data/banter', () => ({ banter: () => 'LINE' }));
vi.mock('../src/scenes/heldOnMap', () => ({ SWING_SECONDS: 0.5 }));
vi.mock('../src/scenes/shadow', () => ({ solesY: (_s: unknown, y: number) => y }));
vi.mock('../src/scenes/dojo/mapWeapons', () => ({
  pickupGroundWeaponEntity: vi.fn(),
  startNpcSwing: vi.fn(),
}));
vi.mock('../src/scenes/dojo/scuffle', () => ({ countScuffleBlow: vi.fn(() => false) }));
vi.mock('../src/scenes/dojo/floatText', () => ({ showOverworldFloat: vi.fn() }));
vi.mock('../src/scenes/dojo/hpBar', () => ({ updateEntityHpBar: vi.fn() }));
vi.mock('../src/scenes/dojo/crowd', () => ({ pickRovingWaypoint: () => ({ x: 300, y: 300 }) }));
vi.mock('../src/scenes/dojo/encounters', () => ({
  say: sayMock,
  talkTo: vi.fn(),
  triggerWrestlerAltercation: vi.fn(),
}));

import { POSE } from '../src/systems/paperDoll';
import { startNpcSwing } from '../src/scenes/dojo/mapWeapons';
import { countScuffleBlow } from '../src/scenes/dojo/scuffle';
import { showOverworldFloat } from '../src/scenes/dojo/floatText';
import { sound } from '../src/systems/audio';
import { performOverworldAttack } from '../src/scenes/dojo/mapFight';
import { chooseHeading, tradeBlows, tradeBlowsWithPlayer } from '../src/scenes/dojo/rovers';
import { tapToTalk } from '../src/scenes/dojo/tapToTalk';

function entity(id: string, over: Record<string, unknown> = {}) {
  const frames: number[] = [];
  const sprite: Record<string, unknown> = {
    x: 200,
    y: 400,
    active: true,
    texture: { key: `tex_${id}` },
    frames,
  };
  sprite.setPosition = (x: number, y: number) => Object.assign(sprite, { x, y });
  sprite.setFrame = (frame: number) => {
    frames.push(frame);
    return sprite;
  };
  for (const name of ['setFlipX', 'setTint', 'clearTint', 'setAlpha', 'setDepth']) sprite[name] = () => sprite;
  const part: Record<string, unknown> = {};
  for (const name of ['setPosition', 'setVisible', 'setDepth', 'setScale']) part[name] = () => part;
  return {
    wrestlerId: id,
    stableId: null,
    isAlly: false,
    isJailed: false,
    isFan: false,
    ready: true,
    sprite,
    shadow: part,
    label: part,
    hpBarBg: part,
    hpBarFill: part,
    baseScale: 1,
    hp: 100,
    maxHp: 100,
    hostileTo: null,
    recoverIn: 0,
    heldWeaponId: null,
    attackCooldown: 0,
    stunTimer: 0,
    bracedFor: 0,
    swingFor: 0,
    owes: 0,
    knockedOut: false,
    targetX: 300,
    targetY: 400,
    speed: 120,
    pauseTimer: 0,
    walkPhase: 0,
    ...over,
  };
}

function makeDojo(over: Record<string, unknown> = {}) {
  const playerFrames: number[] = [];
  const player = {
    x: 100,
    y: 400,
    flipX: false,
    active: true,
    texture: { key: 'tex_player' },
    frames: playerFrames,
    setFrame: (frame: number) => {
      playerFrames.push(frame);
      return player;
    },
  };
  return {
    cameras: { main: { shake: vi.fn(), getWorldPoint: () => ({ x: 100, y: 100 }) } },
    celebrateEffect: vi.fn(),
    currentRoom: 'streets',
    fit: 1,
    game: { events: { emit: vi.fn() } },
    groundWeapons: [],
    modalOpen: false,
    people: 1,
    player,
    playerReady: true,
    playerAttackAnimTimer: 0,
    playerAttackCooldown: 0,
    playerSwing: null,
    rovingWrestlers: [] as ReturnType<typeof entity>[],
    time: { delayedCall: vi.fn() },
    pace: 1,
    playerHp: 100,
    playerMaxHp: 100,
    targetWrestlerId: null,
    moveTarget: null,
    ...over,
  };
}

beforeEach(() => {
  framesReady.mockReset();
  framesReady.mockReturnValue(true);
  sheetComplete.mockReset();
  sheetComplete.mockReturnValue(true);
  sayMock.mockClear();
  vi.mocked(startNpcSwing).mockClear();
  vi.mocked(countScuffleBlow).mockClear();
  vi.mocked(showOverworldFloat).mockClear();
  vi.mocked(sound.playSfx).mockClear();
});

describe('overworld combat needs both ready bodies and poses', () => {
  it('does not damage, stagger or scuffle a target whose body is not ready', () => {
    const hidden = entity('hidden', { ready: false });
    Object.assign(hidden.sprite, { x: 130, y: 400 });
    const dojo = makeDojo({ rovingWrestlers: [hidden] });
    performOverworldAttack(dojo as never, 'punch');
    expect(hidden.hp).toBe(100);
    expect(hidden.hostileTo).toBeNull();
    expect(hidden.stunTimer).toBe(0);
    expect(hidden.attackCooldown).toBe(0);
    expect(startNpcSwing).not.toHaveBeenCalled();
    expect(countScuffleBlow).not.toHaveBeenCalled();
  });

  it('does not damage a target missing the hurt frame', () => {
    framesReady.mockImplementation((key, poses) => !(key === 'tex_hidden' && poses.includes(POSE.HURT)));
    const hidden = entity('hidden');
    Object.assign(hidden.sprite, { x: 130, y: 400 });
    const dojo = makeDojo({ rovingWrestlers: [hidden] });
    performOverworldAttack(dojo as never, 'punch');
    expect(hidden.hp).toBe(100);
    expect(hidden.hostileTo).toBeNull();
    expect(countScuffleBlow).not.toHaveBeenCalled();
  });

  it('still hits a ready target with the required hurt frame', () => {
    const target = entity('target');
    Object.assign(target.sprite, { x: 130, y: 400 });
    const dojo = makeDojo({ rovingWrestlers: [target] });
    performOverworldAttack(dojo as never, 'punch');
    expect(target.hp).toBeLessThan(100);
    expect(target.hostileTo).toBe('player');
    expect(dojo.playerAttackCooldown).toBe(0.3);
    expect(dojo.player.frames).toContain(POSE.STRIKE);
  });

  it('does not let an incomplete sheet fight even when required frames are reported ready', () => {
    sheetComplete.mockImplementation((key) => key !== 'tex_target' && key !== 'tex_player');
    const target = entity('target');
    Object.assign(target.sprite, { x: 130, y: 400 });
    const dojo = makeDojo({ rovingWrestlers: [target] });
    performOverworldAttack(dojo as never, 'punch');
    expect(target.hp).toBe(100);
    expect(dojo.playerAttackCooldown).toBe(0);
    expect(dojo.player.frames).toEqual([]);
  });

  it('does not let an unready player swing or start a cooldown', () => {
    for (const setup of [
      { playerReady: false },
      {
        framesReady: (key: string, poses: number[]) => !(key === 'tex_player' && poses.includes(POSE.STRIKE)),
      },
    ]) {
      framesReady.mockReturnValue(true);
      const target = entity('target');
      Object.assign(target.sprite, { x: 130, y: 400 });
      const dojo = makeDojo({ rovingWrestlers: [target], ...setup });
      if ('framesReady' in setup && setup.framesReady) framesReady.mockImplementation(setup.framesReady);
      performOverworldAttack(dojo as never, 'punch');
      expect(target.hp).toBe(100);
      expect(dojo.playerAttackCooldown).toBe(0);
      expect(dojo.playerAttackAnimTimer).toBe(0);
      expect(dojo.player.frames).toEqual([]);
      expect(sound.playSfx).not.toHaveBeenCalled();
      expect(showOverworldFloat).not.toHaveBeenCalled();
    }
  });

  it('does not let a hidden wrestler take a tap from the person behind him', () => {
    let press: (...args: unknown[]) => void = () => {};
    const who = { width: 384, height: 384, setInteractive: vi.fn(), on: vi.fn((_e, fn) => (press = fn)) };
    const hidden = entity('hidden', { ready: false });
    Object.assign(hidden.sprite, { x: 100, y: 144 });
    const dojo = makeDojo({ rovingWrestlers: [hidden] });
    tapToTalk(dojo as never, who as never, () => 'Hello.');
    const event = { stopPropagation: vi.fn() };
    press({ x: 0, y: 0 }, 0, 0, event);
    expect(sayMock).toHaveBeenCalled();
    expect(event.stopPropagation).toHaveBeenCalled();
  });
});

describe('roving wrestlers only trade blows with ready actors', () => {
  it('keeps a hostile man walking neutrally when the player is not ready', () => {
    const r = entity('r', { hostileTo: 'player' });
    Object.assign(r.sprite, { x: 200, y: 400 });
    for (const setup of [{ playerReady: false }, { missingHurt: true }]) {
      framesReady.mockReturnValue(true);
      if (setup.missingHurt)
        framesReady.mockImplementation((key, poses) => !(key === 'tex_player' && poses.includes(POSE.HURT)));
      const dojo = makeDojo({ playerReady: setup.playerReady ?? true });
      const heading = chooseHeading(dojo as never, r as never, 0);
      expect(heading.playerIsFoe).toBe(false);
      expect(heading.desiredX).toBe(r.targetX);
      expect(heading.desiredY).toBe(r.targetY);
      expect(heading.moveSpeed).toBe(r.speed);
    }
  });

  it('lets a ready hostile man chase a ready player', () => {
    const r = entity('r', { hostileTo: 'player' });
    const dojo = makeDojo();
    const heading = chooseHeading(dojo as never, r as never, 0);
    expect(heading.playerIsFoe).toBe(true);
    expect(heading.desiredX).toBe(100);
    expect(heading.moveSpeed).toBeGreaterThan(r.speed);
  });

  it('does not target a foe whose body or hurt pose is not ready', () => {
    const r = entity('r', { hostileTo: 'foe' });
    const foe = entity('foe', { ready: false });
    Object.assign(foe.sprite, { x: 220, y: 400 });
    const dojo = makeDojo({ rovingWrestlers: [r, foe] });
    const heading = chooseHeading(dojo as never, r as never, 0);
    expect(heading.foeEntity).toBeNull();
    expect(heading.desiredX).toBe(r.targetX);
  });

  it('does not let an unready rover hit the player or start a swing', () => {
    for (const setup of [
      { roverReady: false, playerReady: true },
      { roverReady: true, playerReady: false },
    ]) {
      framesReady.mockReturnValue(true);
      const r = entity('r', { ready: setup.roverReady });
      Object.assign(r.sprite, { x: 110, y: 400 });
      const dojo = makeDojo({ playerReady: setup.playerReady, rovingWrestlers: [r] });
      expect(tradeBlowsWithPlayer(dojo as never, r as never)).toBe(false);
      expect(dojo.playerHp).toBe(100);
      expect(r.attackCooldown).toBe(0);
      expect(startNpcSwing).not.toHaveBeenCalled();
      expect(showOverworldFloat).not.toHaveBeenCalled();
      expect(dojo.player.frames).toEqual([]);
    }
  });

  it('does not let a rover hit the player without the required strike or hurt frames', () => {
    framesReady.mockImplementation(
      (key, poses) =>
        !((key === 'tex_r' && poses.includes(POSE.STRIKE)) || (key === 'tex_player' && poses.includes(POSE.HURT)))
    );
    const r = entity('r');
    Object.assign(r.sprite, { x: 110, y: 400 });
    const dojo = makeDojo({ rovingWrestlers: [r] });
    expect(tradeBlowsWithPlayer(dojo as never, r as never)).toBe(false);
    expect(dojo.playerHp).toBe(100);
    expect(r.attackCooldown).toBe(0);
  });

  it('lets a ready rover hit a ready player', () => {
    const r = entity('r');
    Object.assign(r.sprite, { x: 110, y: 400 });
    const dojo = makeDojo({ rovingWrestlers: [r] });
    expect(tradeBlowsWithPlayer(dojo as never, r as never)).toBe(false);
    expect(dojo.playerHp).toBe(90);
    expect(r.attackCooldown).toBe(1.15);
    expect(startNpcSwing).toHaveBeenCalled();
    expect(dojo.player.frames).toContain(POSE.HURT);
  });

  it('does not let two rovers trade blows while either body or hurt pose is not ready', () => {
    for (const setup of [
      { roverReady: false, foeReady: true },
      { roverReady: true, foeReady: false },
    ]) {
      framesReady.mockReturnValue(true);
      const r = entity('r', { ready: setup.roverReady });
      Object.assign(r.sprite, { x: 200, y: 400 });
      const foe = entity('foe', { ready: setup.foeReady });
      Object.assign(foe.sprite, { x: 210, y: 400 });
      const dojo = makeDojo({ rovingWrestlers: [r, foe] });
      tradeBlows(dojo as never, r as never, foe as never);
      expect(foe.hp).toBe(100);
      expect(r.attackCooldown).toBe(0);
      expect(startNpcSwing).not.toHaveBeenCalled();
    }
  });

  it('lets two ready rovers trade blows', () => {
    const r = entity('r');
    Object.assign(r.sprite, { x: 200, y: 400 });
    const foe = entity('foe');
    Object.assign(foe.sprite, { x: 210, y: 400 });
    const dojo = makeDojo({ rovingWrestlers: [r, foe] });
    tradeBlows(dojo as never, r as never, foe as never);
    expect(foe.hp).toBe(88);
    expect(foe.hostileTo).toBe('r');
    expect(r.attackCooldown).toBe(1.05);
    expect(startNpcSwing).toHaveBeenCalled();
    expect(r.sprite.frames).toContain(POSE.STRIKE);
  });
});
