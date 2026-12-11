import Phaser from 'phaser';
import { EMOTIONS_2D, GAME_HEIGHT, GAME_WIDTH } from '../config/worldCatalog.js';
import AuthoritativeGameEngine from '../../server/game-state/AuthoritativeGameEngine.js';
import Monster2DRenderer from '../characters/Monster2DRenderer.js';
import ParallaxWorldRenderer from '../maps/ParallaxWorldRenderer.js';
import socketMultiplayer from '../multiplayer/SocketMultiplayer.js';
import audioManager from '../systems/AudioManager.js';
import progressManager from '../systems/ProgressManager.js';
import webFX from '../systems/WebFXManager.js';

/**
 * Unified 2D Phaser 3 Gameplay Scene.
 * Works identically for BOTH:
 * - Online 2-Device Multiplayer (Authoritative Server Snapshots)
 * - Play With Friend (Local Shared-Keyboard / Touch Co-op)
 */
export default class Game2DScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Game2DScene' });
  }

  init(data) {
    this.mode = data?.mode || 'local'; // 'local' | 'online'
    this.worldId = data?.worldId || 'candy_kingdom';
    this.levelNum = data?.levelNum || 1;
    this.characterId = data?.characterId || progressManager.getSelectedCharacter();
    this.skinId = data?.skinId || 'default';
    this.initialSnapshot = data?.initialSnapshot || null;
    this.onHudSync = data?.onHudSync || null;
    this.onGameEnded = data?.onGameEnded || null;
  }

  create() {
    this.sceneToken = `game2d_${this.worldId}_${this.levelNum}_${Date.now()}`;
    audioManager.setSceneToken(this.sceneToken);
    audioManager.playMusic(this.worldId, this.sceneToken);
    audioManager.startAmbience(this.worldId, this.sceneToken);

    this.localEngine = new AuthoritativeGameEngine({
      characterId: this.characterId,
      skinId: this.skinId,
      worldId: this.worldId,
      levelNum: this.levelNum
    });

    const spec = this.localEngine.spec;
    const quality = progressManager.getSettings().quality || 'medium';
    this.worldRenderer = new ParallaxWorldRenderer(this, spec, quality);

    const startSnap = this.initialSnapshot || this.localEngine.getSnapshot();
    this.latestSnapshot = startSnap;

    this.monsterView = new Monster2DRenderer(
      this,
      startSnap.monster.x,
      startSnap.monster.y,
      this.characterId,
      this.skinId
    );

    this.cameras.main.setBounds(0, 0, spec.worldWidth, GAME_HEIGHT);
    this.cameras.main.startFollow(this.monsterView.container, true, 0.14, 0.14, -120, 40);

    // Input state for P2
    this.p2Keys = this.input.keyboard.addKeys({
      left: Phaser.Input.Keyboard.KeyCodes.LEFT,
      right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      up: Phaser.Input.Keyboard.KeyCodes.UP,
      down: Phaser.Input.Keyboard.KeyCodes.DOWN,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      d: Phaser.Input.Keyboard.KeyCodes.D,
      w: Phaser.Input.Keyboard.KeyCodes.W,
      s: Phaser.Input.Keyboard.KeyCodes.S,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      e: Phaser.Input.Keyboard.KeyCodes.E,
      enter: Phaser.Input.Keyboard.KeyCodes.ENTER
    });

    this.p1Keys = this.input.keyboard.addKeys({
      one: Phaser.Input.Keyboard.KeyCodes.ONE,
      two: Phaser.Input.Keyboard.KeyCodes.TWO,
      three: Phaser.Input.Keyboard.KeyCodes.THREE,
      four: Phaser.Input.Keyboard.KeyCodes.FOUR,
      five: Phaser.Input.Keyboard.KeyCodes.FIVE,
      z: Phaser.Input.Keyboard.KeyCodes.Z,
      x: Phaser.Input.Keyboard.KeyCodes.X,
      c: Phaser.Input.Keyboard.KeyCodes.C,
      v: Phaser.Input.Keyboard.KeyCodes.V,
      b: Phaser.Input.Keyboard.KeyCodes.B
    });

    this.touchP2 = { left: false, right: false, jump: false, crouch: false, interact: false };
    this.ended = false;
    this.lastSentP2Json = '';

    // Listen for authoritative online snapshots
    this.unsubNet = socketMultiplayer.on((ev, payload) => {
      if (this.mode !== 'online') return;
      if (ev === 'game_state') {
        this.latestSnapshot = payload;
        this.processEvents(payload.events || []);
      }
    });

    this.events.once('shutdown', () => {
      if (this.unsubNet) this.unsubNet();
      audioManager.stopAmbience();
      audioManager.stopBossAudio();
    });
  }

  selectEmotion(emotionId) {
    if (this.ended) return;
    if (this.mode === 'online') {
      if (socketMultiplayer.role !== 'p1') return;
      socketMultiplayer.sendEmotion(emotionId);
    } else {
      this.localEngine.setEmotion(emotionId);
    }
  }

  setTouchP2(key, value) {
    this.touchP2[key] = Boolean(value);
  }

  getP2InputState() {
    const k = this.p2Keys;
    return {
      left: k.left.isDown || k.a.isDown || this.touchP2.left,
      right: k.right.isDown || k.d.isDown || this.touchP2.right,
      jump: k.up.isDown || k.w.isDown || k.space.isDown || this.touchP2.jump,
      crouch: k.down.isDown || k.s.isDown || this.touchP2.crouch,
      interact: k.e.isDown || k.enter.isDown || this.touchP2.interact
    };
  }

  processEvents(events) {
    for (const ev of events) {
      if (ev.type === 'emotion_changed') {
        const cfg = EMOTIONS_2D[ev.emotion];
        webFX.setEmotionAura(ev.emotion);
        webFX.triggerRipple(cfg.colorHex, 0.5, 0.5);
        audioManager.playEmotionVoice(this.characterId, ev.emotion, this.sceneToken);
        this.worldRenderer.spawnBurst(
          this.monsterView.container.x,
          this.monsterView.container.y,
          cfg.colorInt,
          10
        );
      } else if (ev.type === 'jump') {
        audioManager.playJump(this.characterId, this.sceneToken);
        this.worldRenderer.spawnBurst(
          this.monsterView.container.x,
          this.monsterView.container.y + 22,
          0xffffff,
          5
        );
      } else if (ev.type === 'bounce') {
        audioManager.playAbility('bloby', this.sceneToken);
        this.worldRenderer.spawnBurst(ev.x, ev.y, 0xfacc15, 10);
      } else if (ev.type === 'smash' || ev.type === 'wall_broken') {
        audioManager.playAbility('grumbo', this.sceneToken);
        this.cameras.main.shake(170, 0.012);
        webFX.triggerShellShake();
        this.worldRenderer.spawnBurst(ev.x, ev.y, 0xef4444, 12);
      } else if (ev.type === 'dash') {
        audioManager.playAbility('zippy', this.sceneToken);
        this.worldRenderer.spawnBurst(ev.x, ev.y, 0xf97316, 10);
      } else if (ev.type === 'collectible') {
        audioManager.playCollectible(ev.kind, this.sceneToken);
        this.worldRenderer.spawnBurst(ev.x, ev.y, 0x38bdf8, 8);
      } else if (ev.type === 'switch_activated' || ev.type === 'boss_stunned') {
        audioManager.playSwitch(this.sceneToken);
      } else if (ev.type === 'checkpoint') {
        audioManager.playCheckpoint(this.sceneToken);
      } else if (ev.type === 'combo') {
        audioManager.playCombo(this.sceneToken);
      } else if (ev.type === 'boss_hit') {
        audioManager.playBossHit(this.sceneToken);
        this.cameras.main.shake(150, 0.01);
      } else if (ev.type === 'boss_defeated') {
        audioManager.playBossDefeated(this.sceneToken);
        webFX.triggerFlash('rgba(250, 204, 21, 0.35)');
      } else if (ev.type === 'hurt') {
        audioManager.playHurt(this.characterId, this.sceneToken);
        webFX.triggerFlash('rgba(239, 68, 68, 0.3)');
      } else if (ev.type === 'level_complete' || ev.type === 'game_over') {
        if (!this.ended) {
          this.ended = true;
          if (this.onGameEnded) this.onGameEnded(ev.type === 'level_complete', this.latestSnapshot);
        }
      }
    }
  }

  update(time, delta) {
    if (this.ended) return;

    // P1 Keyboard shortcuts (in Local Mode OR Online P1)
    if (this.mode === 'local' || socketMultiplayer.role === 'p1') {
      const p1 = this.p1Keys;
      if (Phaser.Input.Keyboard.JustDown(p1.one) || Phaser.Input.Keyboard.JustDown(p1.z)) this.selectEmotion('angry');
      else if (Phaser.Input.Keyboard.JustDown(p1.two) || Phaser.Input.Keyboard.JustDown(p1.x)) this.selectEmotion('happy');
      else if (Phaser.Input.Keyboard.JustDown(p1.three) || Phaser.Input.Keyboard.JustDown(p1.c)) this.selectEmotion('scared');
      else if (Phaser.Input.Keyboard.JustDown(p1.four) || Phaser.Input.Keyboard.JustDown(p1.v)) this.selectEmotion('sad');
      else if (Phaser.Input.Keyboard.JustDown(p1.five) || Phaser.Input.Keyboard.JustDown(p1.b)) this.selectEmotion('excited');
    }

    // P2 Inputs (in Local Mode OR Online P2)
    if (this.mode === 'local') {
      this.localEngine.setP2Input(this.getP2InputState());
      this.localEngine.step(Math.min(0.05, delta / 1000));
      this.latestSnapshot = this.localEngine.getSnapshot();
      this.processEvents(this.latestSnapshot.events || []);
    } else if (socketMultiplayer.role === 'p2') {
      const p2State = this.getP2InputState();
      const json = JSON.stringify(p2State);
      if (json !== this.lastSentP2Json) {
        this.lastSentP2Json = json;
        socketMultiplayer.sendP2Input(p2State);
      }
    }

    if (this.latestSnapshot) {
      this.monsterView.syncState(this.latestSnapshot.monster, delta);
      this.worldRenderer.syncSnapshot(this.latestSnapshot, time, delta);
      if (this.onHudSync) this.onHudSync(this.latestSnapshot);
    }
  }
}
