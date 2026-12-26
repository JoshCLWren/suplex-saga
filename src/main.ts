import Phaser from 'phaser';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import type { DojoScene } from './scenes/DojoScene';
import { DojoScene as DojoSceneClass } from './scenes/DojoScene';
import { sound } from './systems/audio';
import { gameState } from './systems/gameState';
import { UIManager } from './ui/UIManager';
import { openMoveViewer } from './viewer/moveViewer';

async function bootstrap(): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  void sound.init();
  const hasSave = await gameState.hydrate();

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#090b16',
    pixelArt: true,
    antialias: false,
    roundPixels: false,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    scene: [BootScene, DojoSceneClass, BattleScene],
  };

  const game = new Phaser.Game(config);
  const ui = new UIManager(game);

  const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
  const hintEl = document.getElementById('title-controls-hint');
  if (hintEl && isTouch) {
    hintEl.textContent = 'MAKE YOUR WRESTLER • TAP FLOOR TO WALK • TAP CONTROLS TO TRAIN & FIGHT';
  }

  const titleOverlay = document.getElementById('title-overlay')!;
  const btnStartNew = document.getElementById('btn-start-new') as HTMLButtonElement;
  const btnContinue = document.getElementById('btn-continue') as HTMLButtonElement;

  let assetsReady = false;

  const startFlow = async (isNewGame: boolean) => {
    if (!assetsReady) return;
    sound.unlock();
    sound.playSfx('sfx_bell');
    titleOverlay.classList.add('hidden');

    if (isNewGame || !gameState.data.draftCompleted) {
      await gameState.resetNewGame();
      gameState.screen = 'draft';
      sound.playBgm('bgm_dojo');
      ui.openDraftScreen();
      return;
    }

    gameState.screen = 'playing';
    gameState.startAutoSave();
    const dojo = game.scene.getScene('DojoScene') as DojoScene | undefined;
    dojo?.refreshPlayerSprite(true);
    dojo?.rebuildDojoScouts();
    dojo?.refreshNpcBadges();
    sound.playBgm('bgm_dojo');
    ui.showOverworld();
  };

  game.events.on('assets-progress', (done: number) => {
    if (!assetsReady) btnStartNew.textContent = `LOADING RING... ${Math.round(done * 100)}%`;
  });
  game.events.once('assets-failed', () => {
    btnStartNew.disabled = false;
    btnStartNew.textContent = 'LOADING FAILED: TAP TO RETRY';
    btnStartNew.addEventListener('click', () => location.reload(), { once: true });
  });

  game.events.once('assets-ready', () => {
    assetsReady = true;
    const viewMoves = () => void openMoveViewer(game, () => window.game?.startMatch?.('singles'));
    if (location.hash === '#moves') return viewMoves();
    // a phone app may drop the #moves from a link, so there is a way in from here too
    const votes = btnStartNew.cloneNode() as HTMLButtonElement;
    votes.id = 'btn-move-votes';
    votes.textContent = 'MOVE VOTES';
    votes.disabled = false;
    votes.addEventListener('click', viewMoves);
    btnStartNew.parentElement!.append(votes);
    btnStartNew.disabled = false;
    btnStartNew.textContent = hasSave ? 'NEW SAGA' : 'PRESS START';
    if (hasSave && gameState.data.draftCompleted) {
      btnContinue.classList.remove('hidden');
    }
  });

  btnStartNew.addEventListener('click', () => {
    void startFlow(true);
  });

  btnContinue.addEventListener('click', () => {
    void startFlow(false);
  });

  window.addEventListener('keydown', (e) => {
    if (gameState.screen === 'title' && assetsReady && (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ')) {
      e.preventDefault();
      void startFlow(!hasSave || !gameState.data.draftCompleted);
    }
  });

  game.canvas?.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  // Expose deterministic window.game handle for playtesting & debugging
  window.game = {
    get state() {
      const dojo = game.scene.getScene('DojoScene') as DojoScene | undefined;
      const pos =
        gameState.screen === 'playing' && dojo?.scene?.isActive()
          ? dojo.getPlayerPosition()
          : gameState.data.playerPos;
      return {
        screen: gameState.screen,
        score: gameState.getScore(),
        lives: gameState.data.rosterIds.length,
        cash: gameState.data.cash,
        wins: gameState.data.wins,
        popularity: gameState.data.popularity,
        rosterCount: gameState.data.rosterIds.length,
        champion: gameState.data.champion,
        activeMatchId: gameState.activeMatchId,
        currentRoom: dojo?.getCurrentRoom?.() ?? gameState.data.currentRoom,
        player: pos,
      };
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = (seconds * 1000) / steps;
      let t = performance.now();
      for (let i = 0; i < steps; i++) {
        t += dt;
        game.step(t, dt);
      }
    },
    pause() {
      game.scene.scenes.forEach((s) => {
        if (s.scene.isActive()) s.scene.pause();
      });
    },
    resume() {
      game.scene.scenes.forEach((s) => {
        if (s.scene.isPaused()) s.scene.resume();
      });
    },
    goToRoom(room) {
      const dojo = game.scene.getScene('DojoScene') as DojoScene | undefined;
      dojo?.switchRoom(room);
    },
    startMatch(matchId: string) {
      if (gameState.screen === 'title') {
        titleOverlay.classList.add('hidden');
      }
      sound.unlock();
      if (matchId === 'royal') {
        ui.startCustomMatch(gameState.createRoyal());
        return;
      }
      if (matchId === 'gauntlet') {
        ui.startCustomMatch(gameState.createGauntlet());
      } else if (matchId === 'steel_cage') {
        ui.startCustomMatch(gameState.createSteelCageMatch());
      } else if (matchId === 'hardcore') {
        ui.startCustomMatch(gameState.createHardcoreMatch());
      } else if (matchId === 'elimination') {
        ui.startCustomMatch(gameState.createEliminationMatch());
      } else if (matchId === 'handicap_1v2' || matchId === 'handicap_2v3') {
        ui.startCustomMatch(gameState.createHandicapMatch(matchId));
      } else if (matchId === 'singles' || matchId === 'tag' || matchId === 'trios') {
        ui.startCustomMatch(gameState.createTitleMatch(matchId));
      } else {
        const stableId = gameState.data.rivalStables[0]?.id ?? '';
        ui.startCustomMatch(gameState.createRandomMatchForStable(stableId));
      }
    },
  };
}

void bootstrap();
