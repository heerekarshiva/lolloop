import Phaser from 'phaser';
import {
  CHARACTERS,
  ENVIRONMENT_ORDER,
  ENVIRONMENTS,
  GAME_HEIGHT,
  GAME_WIDTH
} from '../config/gameConfig.js';
import { createCharacter } from '../characters/createCharacter.js';
import audioManager from '../systems/AudioManager.js';
import progressManager from '../systems/ProgressManager.js';
import EmotionManager from '../systems/EmotionManager.js';
import MovementController from '../systems/MovementController.js';
import SpecialAbilityManager from '../systems/SpecialAbilityManager.js';
import EnvironmentManager from '../systems/EnvironmentManager.js';
import CollectibleManager from '../systems/CollectibleManager.js';
import DifficultyManager from '../systems/DifficultyManager.js';
import ScoreManager from '../systems/ScoreManager.js';
import CheckpointManager from '../systems/CheckpointManager.js';
import ProceduralLevelGenerator from '../systems/ProceduralLevelGenerator.js';
import BossManager from '../systems/BossManager.js';
import GameHUD from '../ui/GameHUD.js';
import PauseMenu from '../ui/PauseMenu.js';
import webFX from '../systems/WebFXManager.js';
import socketMultiplayer from '../multiplayer/SocketMultiplayer.js';
import appShell from '../ui/AppShell.js';

const ENDLESS_CHALLENGES = [
  { id: 'crystals', label: 'Collect 6 Emotion Crystals', target: 6 },
  { id: 'switch', label: 'Activate an Emotion Switch (P1 + P2)', target: 1 },
  { id: 'ability', label: 'Use Special Ability 2 times', target: 2 },
  { id: 'checkpoint', label: 'Reach a Checkpoint Flag', target: 1 }
];

export default class UnlimitedModeScene extends Phaser.Scene {
  constructor() {
    super({ key: 'UnlimitedModeScene' });
  }

  init(data) {
    this.view = data?.view || 'menu';
    // Unlimited uses random procedural levels that can't be mirrored exactly on two devices,
    // so online rooms run the deterministic Story chapters instead.
    this.isOnline = false;
  }

  create() {
    this.sceneToken = `unlimited_${this.view}_${Date.now()}`;
    audioManager.setSceneToken(this.sceneToken);
    audioManager.stopBossAudio();
    this.cleaned = false;
    this.events.once('shutdown', () => this.cleanupScene());
    this.events.once('destroy', () => this.cleanupScene());

    if (this.view === 'menu') {
      appShell.onGameplayEnd();
      this.createUnlimitedMenu();
    } else {
      appShell.onGameplayStart();
      this.createUnlimitedGameplay();
    }
  }

  createUnlimitedMenu() {
    audioManager.stopAmbience();
    audioManager.playMusic('menu', this.sceneToken);

    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_crystal_cavern');
    bg.setScale(Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height));
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x060414, 0.6);

    this.add
      .text(GAME_WIDTH / 2, 62, 'UNLIMITED ADVENTURE MODE', {
        fontFamily: 'Fredoka',
        fontSize: '44px',
        color: '#38bdf8',
        stroke: '#09061a',
        strokeThickness: 8
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 108, 'No Finish Line. Just Keep Playing!', {
        fontFamily: 'Nunito',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#fde047'
      })
      .setOrigin(0.5);

    const charId = progressManager.getSelectedCharacter();
    const char = CHARACTERS[charId];
    const uStats = progressManager.data.unlimited;

    // Left panel: Selected Monster & High Scores
    const leftCard = this.add
      .rectangle(340, 345, 480, 360, 0x110a28, 0.92)
      .setStrokeStyle(3, char.primaryColor);
    const portrait = this.add.image(340, 250, `portrait_${charId}`).setDisplaySize(145, 145);
    this.add
      .text(340, 340, `${char.name.toUpperCase()} — ${char.abilityName}`, {
        fontFamily: 'Fredoka',
        fontSize: '22px',
        color: char.accentHex
      })
      .setOrigin(0.5);
    this.add
      .text(
        340,
        420,
        [
          `🏆 Best Personal Score: ${uStats.highScore}`,
          `🏔 Highest Stage Reached: Stage ${uStats.highestStage}`,
          `📏 Best Distance: ${uStats.bestDistance} m`,
          `💎 Total Collectibles: ${uStats.totalCollectibles}`
        ].join('\n'),
        {
          fontFamily: 'Nunito',
          fontSize: '17px',
          fontStyle: 'bold',
          lineSpacing: 7,
          color: '#f8fafc',
          align: 'center'
        }
      )
      .setOrigin(0.5);

    // Right panel: Starting Environment Preference & Instructions
    const rightCard = this.add
      .rectangle(910, 345, 520, 360, 0x110a28, 0.92)
      .setStrokeStyle(3, 0x38bdf8);

    this.add
      .text(910, 195, 'STARTING WORLD PREFERENCE', {
        fontFamily: 'Fredoka',
        fontSize: '21px',
        color: '#fde047'
      })
      .setOrigin(0.5);

    const envChoices = [
      { id: 'auto', label: '🌐 Auto Rotate (Start Fantasy Island)' },
      { id: 'fantasy_island', label: '🏝 Fantasy Island' },
      { id: 'candy_world', label: '🍭 Candy World' },
      { id: 'lava_world', label: '🌋 Lava World' },
      { id: 'magical_forest', label: '🌲 Magical Forest' }
    ];

    this.envButtons = {};
    envChoices.forEach((c, idx) => {
      const y = 242 + idx * 38;
      const btn = this.add
        .rectangle(910, y, 420, 32, 0x1e293b)
        .setStrokeStyle(2, 0x64748b)
        .setInteractive({ useHandCursor: true });
      const lbl = this.add
        .text(910, y, c.label, {
          fontFamily: 'Nunito',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffffff'
        })
        .setOrigin(0.5);
      btn.on('pointerdown', () => {
        progressManager.setPreferredEnvironment(c.id);
        audioManager.playUI('click');
        this.refreshEnvButtons();
      });
      this.envButtons[c.id] = { btn, lbl };
    });
    this.refreshEnvButtons();

    this.add
      .text(
        910,
        465,
        'Worlds rotate smoothly every 2 stages!\nClear optional Co-op Challenges & Rift Guardians for huge combos.',
        {
          fontFamily: 'Nunito',
          fontSize: '14px',
          color: '#cbd5e1',
          align: 'center'
        }
      )
      .setOrigin(0.5);

    // Bottom buttons
    const playBtn = this.add
      .rectangle(GAME_WIDTH / 2 - 190, 610, 290, 56, 0x22c55e)
      .setStrokeStyle(3, 0xffffff, 0.5)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(GAME_WIDTH / 2 - 190, 610, '♾ PLAY ENDLESS', {
        fontFamily: 'Fredoka',
        fontSize: '24px',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    playBtn.on('pointerdown', () => {
      audioManager.playUI('click');
      this.scene.start('UnlimitedModeScene', { view: 'play' });
    });

    const charBtn = this.add
      .rectangle(GAME_WIDTH / 2 + 95, 610, 210, 52, 0xdb2777)
      .setStrokeStyle(2, 0xffffff, 0.4)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(GAME_WIDTH / 2 + 95, 610, '👾 HERO SELECT', {
        fontFamily: 'Nunito',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    charBtn.on('pointerdown', () => {
      audioManager.playUI('click');
      this.scene.start('CharacterSelectionScene', { returnTo: 'UnlimitedModeScene' });
    });

    const backBtn = this.add
      .rectangle(GAME_WIDTH / 2 + 310, 610, 170, 52, 0x334155)
      .setStrokeStyle(2, 0xffffff, 0.4)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(GAME_WIDTH / 2 + 310, 610, '← MENU', {
        fontFamily: 'Nunito',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    backBtn.on('pointerdown', () => {
      audioManager.playUI('back');
      this.scene.start('MainMenuScene');
    });
  }

  refreshEnvButtons() {
    const pref = progressManager.getPreferredEnvironment();
    for (const [id, entry] of Object.entries(this.envButtons)) {
      const active = id === pref;
      entry.btn.setFillStyle(active ? 0x0284c7 : 0x1e293b);
      entry.btn.setStrokeStyle(2, active ? 0xfde047 : 0x475569);
    }
  }

  createUnlimitedGameplay() {
    const charId = progressManager.getSelectedCharacter();
    const charConfig = CHARACTERS[charId];
    const prefEnv = progressManager.getPreferredEnvironment();
    const startEnv = prefEnv === 'auto' ? 'fantasy_island' : prefEnv;
    this.envIndex = Math.max(0, ENVIRONMENT_ORDER.indexOf(startEnv));

    this.environmentManager = new EnvironmentManager(this, startEnv, this.sceneToken);
    audioManager.playMusic('unlimited', this.sceneToken);

    this.player = createCharacter(this, 180, 470, charId, this.sceneToken);
    this.difficultyManager = new DifficultyManager();
    this.scoreManager = new ScoreManager(this);
    this.collectibleManager = new CollectibleManager(this, this.player, this.sceneToken);
    this.checkpointManager = new CheckpointManager(this, this.player, this.sceneToken);
    this.bossManager = new BossManager(this, this.player, this.sceneToken);

    this.levelGenerator = new ProceduralLevelGenerator(
      this,
      this.player,
      this.difficultyManager,
      this.collectibleManager,
      this.checkpointManager,
      this.environmentManager,
      this.sceneToken
    );
    this.levelGenerator.createStarterZone();

    this.physics.world.setBounds(0, -180, 9999999, GAME_HEIGHT + 360);
    this.cameras.main.setBounds(0, 0, 9999999, GAME_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.1, -180, 40);

    this.emotionManager = new EmotionManager(this, this.player, this.sceneToken);
    this.abilityManager = new SpecialAbilityManager(this, this.player, this.sceneToken);
    this.abilityManager.onAbilityHit = () => {
      if (this.bossManager.active) {
        this.bossManager.tryDamageFromPlayer(true);
      }
      this.progressChallenge('ability', 1);
    };
    this.movementController = new MovementController(this, this.player, this.abilityManager);

    this.pauseMenu = new PauseMenu(this, {
      onRestart: () => this.scene.restart({ view: 'play' }),
      onMainMenu: () => this.scene.start('MainMenuScene')
    });

    this.hud = new GameHUD(this, {
      mode: 'unlimited',
      characterConfig: charConfig,
      emotionManager: this.emotionManager,
      movementController: this.movementController,
      onPause: () => this.pauseMenu.open()
    });

    // Optional Co-op Challenge rotation
    this.challengeIdx = 0;
    this.assignChallenge(0);

    this.events.on('emotion:changed', (emoId) => {
      this.hud.updateEmotionHighlight(emoId);
      if (this.isOnline && socketMultiplayer.role === 'p1') {
        socketMultiplayer.sendEmotion(emoId);
      }
    });

    if (this.isOnline) {
      this.unsubOnline = socketMultiplayer.on((ev, payload) => {
        if (ev === 'p1_emotion' && payload?.emotion && socketMultiplayer.role !== 'p1') {
          this.emotionManager.setEmotion(payload.emotion);
        } else if (ev === 'state_sync' && payload?.state && socketMultiplayer.role === 'p1') {
          const st = payload.state;
          if (Math.hypot(this.player.x - st.x, this.player.y - st.y) > 12) {
            this.player.setPosition(st.x, st.y);
          }
          this.player.body.setVelocity(st.vx, st.vy);
          if (st.facing) this.player.setFacing(st.facing);
        } else if (ev === 'partner_disconnected') {
          this.showFloatingBanner('PARTNER DISCONNECTED — WAITING...', '#fb7185');
        }
      });
    }

    this.events.on('unlimited:switchActivated', () => {
      this.scoreManager.addPickup('token', 80);
      this.progressChallenge('switch', 1);
    });

    this.events.on('unlimited:stageUp', (newStage) => {
      this.difficultyManager.setStage(newStage);
      this.showStageBanner(newStage);

      // Rotate environment smoothly every 2 stages
      if (newStage % 2 === 1) {
        this.envIndex = (this.envIndex + 1) % ENVIRONMENT_ORDER.length;
        const nextEnv = ENVIRONMENT_ORDER[this.envIndex];
        this.environmentManager.applyEnvironment(nextEnv, false);
      }

      // Occasional Mini-Boss milestone at Stage 5, 10, 15...
      if (newStage % 5 === 0 && !this.bossManager.active) {
        const arenaX = Math.max(this.levelGenerator.frontierX + 320, this.player.x + 560);
        this.levelGenerator.spawnBossArenaPlatform(arenaX, 510);
        this.bossManager.spawnBoss('mini_phantom', arenaX, 495, () => {
          this.scoreManager.addBossBonus(600);
          audioManager.playMusic('unlimited', this.sceneToken);
          this.showFloatingBanner('MINI-BOSS DEFEATED! +600', '#4ade80');
        });
      }
    });

    this.events.on('player:damaged', (hp) => {
      this.hud.updateHealth(hp);
      if (hp <= 0) {
        this.finishUnlimitedRun();
      }
    });

    this.events.on('player:healed', (hp) => this.hud.updateHealth(hp));

    this.pauseKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.pKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);

    this.refreshHUD();
  }

  assignChallenge(idx) {
    const tpl = ENDLESS_CHALLENGES[idx % ENDLESS_CHALLENGES.length];
    this.activeChallenge = { ...tpl, current: 0 };
  }

  progressChallenge(id, amount = 1) {
    if (!this.activeChallenge || this.activeChallenge.id !== id) return;
    this.activeChallenge.current = Math.min(
      this.activeChallenge.target,
      this.activeChallenge.current + amount
    );
    if (this.activeChallenge.current >= this.activeChallenge.target) {
      this.scoreManager.addChallengeBonus(250);
      this.showFloatingBanner(`CHALLENGE CLEAR! +250`, '#fde047');
      this.challengeIdx += 1;
      this.assignChallenge(this.challengeIdx);
    }
  }

  showStageBanner(stage) {
    const tier = this.difficultyManager.getTierInfo(stage);
    const env = ENVIRONMENTS[ENVIRONMENT_ORDER[this.envIndex]];
    this.showFloatingBanner(`STAGE ${stage} • ${tier.label.toUpperCase()} • ${env.name}`, tier.color);
  }

  showFloatingBanner(msg, color = '#fde047') {
    const txt = this.add
      .text(GAME_WIDTH / 2, 130, msg, {
        fontFamily: 'Fredoka',
        fontSize: '26px',
        color,
        stroke: '#09061a',
        strokeThickness: 6
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(140);
    this.tweens.add({
      targets: txt,
      y: 96,
      alpha: 0,
      duration: 1800,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy()
    });
  }

  finishUnlimitedRun() {
    if (this.player.isDead) return;
    this.player.isDead = true;
    const result = this.scoreManager.commitRun();

    this.scene.start('GameOverScene', {
      mode: 'unlimited',
      score: this.scoreManager.score,
      bestScore: result.stats.highScore,
      distance: this.scoreManager.distance,
      stage: this.scoreManager.stage,
      collectibles: this.scoreManager.totalPickups,
      challengesCompleted: this.scoreManager.challengesCompleted,
      isNewHigh: result.isNewHigh
    });
  }

  refreshHUD() {
    const tier = this.difficultyManager.getTierInfo(this.scoreManager.stage);
    this.hud.updateUnlimitedStats({
      score: this.scoreManager.score,
      bestScore: this.scoreManager.bestScore,
      distance: this.scoreManager.distance,
      stage: this.scoreManager.stage,
      tierLabel: tier.label,
      crystals: this.scoreManager.crystals,
      multiplier: this.scoreManager.multiplier,
      challengeText: `${this.activeChallenge.label} (${this.activeChallenge.current}/${this.activeChallenge.target})`
    });
  }

  update(time, delta) {
    if (this.view !== 'play') return;

    if (
      Phaser.Input.Keyboard.JustDown(this.pauseKey) ||
      Phaser.Input.Keyboard.JustDown(this.pKey)
    ) {
      if (this.pauseMenu.isOpen) this.pauseMenu.close();
      else this.pauseMenu.open();
    }

    if (this.pauseMenu.isOpen || this.player.isDead) return;

    this.emotionManager.update();
    this.movementController.update(delta);
    this.player.update(delta);
    this.scoreManager.update(delta);
    this.scoreManager.updateDistance(this.player.x);

    const camX = this.cameras.main.scrollX;
    const cullBeforeX = camX - 420;

    this.environmentManager.update(delta, camX);
    this.levelGenerator.update(time, delta, this.emotionManager.getEmotion(), camX);
    this.bossManager.update(time, delta, this.emotionManager.getEmotion());

    this.checkpointManager.update(cullBeforeX, () => {
      this.scoreManager.addChallengeBonus(100);
      this.progressChallenge('checkpoint', 1);
    });

    this.collectibleManager.update(time, cullBeforeX, (picked) => {
      this.scoreManager.addPickup(picked.kind, picked.points);
      if (picked.kind === 'crystal') {
        this.progressChallenge('crystals', 1);
      }
    });

    // Fall check: respawn at last checkpoint if hearts remain, otherwise Game Over
    if (this.player.y > GAME_HEIGHT + 90) {
      this.player.takeDamage(0);
      if (this.player.health <= 0) {
        this.finishUnlimitedRun();
        return;
      }
      const cp = this.checkpointManager.getRespawnPoint();
      const safeX = Math.max(cp.x, camX + 140);
      this.player.setPosition(safeX, Math.min(cp.y, 260));
      this.player.body.setVelocity(0, 0);
      webFX.triggerFlash('rgba(56, 189, 248, 0.25)');
    }

    this.hud.updateAbility(this.abilityManager.getCooldownProgress());
    this.refreshHUD();

    if (this.isOnline && socketMultiplayer.role === 'p2') {
      this.netTick = (this.netTick || 0) + delta;
      if (this.netTick >= 45) {
        this.netTick = 0;
        socketMultiplayer.sendStateSync({
          x: this.player.x,
          y: this.player.y,
          vx: this.player.body.velocity.x,
          vy: this.player.body.velocity.y,
          facing: this.player.facing
        });
      }
    }
  }

  cleanupScene() {
    if (this.cleaned) return;
    this.cleaned = true;
    try {
      this.pauseMenu?.unfreeze?.();
      this.time.paused = false;
    } catch {}
    ['emotion:changed', 'unlimited:switchActivated', 'unlimited:stageUp', 'player:damaged', 'player:healed'].forEach((e) => this.events.off(e));
    if (this.unsubOnline) this.unsubOnline();
    audioManager.stopBossAudio();
    audioManager.stopAmbience();
    if (this.environmentManager) this.environmentManager.destroy();
    if (this.bossManager) this.bossManager.cleanup();
    if (this.collectibleManager) this.collectibleManager.destroyAll();
    if (this.checkpointManager) this.checkpointManager.destroyAll();
    if (this.levelGenerator) this.levelGenerator.destroyAll();
  }
}
