import Phaser from 'phaser';
import { CHAPTERS, CHARACTERS, GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import { createCharacter } from '../characters/createCharacter.js';
import audioManager from '../systems/AudioManager.js';
import progressManager from '../systems/ProgressManager.js';
import storyManager from '../systems/StoryManager.js';
import EmotionManager from '../systems/EmotionManager.js';
import MovementController from '../systems/MovementController.js';
import SpecialAbilityManager from '../systems/SpecialAbilityManager.js';
import EnvironmentManager from '../systems/EnvironmentManager.js';
import CollectibleManager from '../systems/CollectibleManager.js';
import MissionManager from '../systems/MissionManager.js';
import BossManager from '../systems/BossManager.js';
import ChapterManager from '../systems/ChapterManager.js';
import GameHUD from '../ui/GameHUD.js';
import PauseMenu from '../ui/PauseMenu.js';
import StoryChapterCard from '../ui/StoryChapterCard.js';
import webFX from '../systems/WebFXManager.js';
import socketMultiplayer from '../multiplayer/SocketMultiplayer.js';

export default class StoryModeScene extends Phaser.Scene {
  constructor() {
    super({ key: 'StoryModeScene' });
  }

  init(data) {
    this.view = data?.view || 'menu';
    this.chapterId = data?.chapterId || progressManager.getNextPlayableChapter();
    this.isOnline = Boolean(data?.online);
  }

  create() {
    this.sceneToken = `story_${this.view}_${this.chapterId}_${Date.now()}`;
    audioManager.setSceneToken(this.sceneToken);
    audioManager.stopBossAudio();
    this.events.once('shutdown', () => this.cleanupScene());

    if (this.view === 'menu') {
      this.createChapterMenu();
    } else {
      this.createStoryGameplay();
    }
  }

  createChapterMenu() {
    audioManager.stopAmbience();
    audioManager.playMusic('menu', this.sceneToken);

    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_fantasy_island');
    bg.setScale(Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height));
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x070416, 0.62);

    this.add
      .text(GAME_WIDTH / 2, 54, 'STORY MODE — THE LOST EMOTION CORE', {
        fontFamily: 'Fredoka',
        fontSize: '40px',
        color: '#fde047',
        stroke: '#1e1b4b',
        strokeThickness: 7
      })
      .setOrigin(0.5);

    this.add
      .text(
        GAME_WIDTH / 2,
        98,
        'Discover Emotionia. Restore all four fragments of the Emotion Core.',
        {
          fontFamily: 'Nunito',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#bae6fd'
        }
      )
      .setOrigin(0.5);

    CHAPTERS.forEach((chap, idx) => {
      const x = 185 + idx * 303;
      const y = 342;
      new StoryChapterCard(this, x, y, chap, {
        unlocked: progressManager.isChapterUnlocked(chap.id),
        completed: progressManager.isChapterCompleted(chap.id),
        onSelect: (id) => this.scene.start('StoryModeScene', { view: 'play', chapterId: id })
      });
    });

    const nextChapter = progressManager.getNextPlayableChapter();
    this.makeMenuBtn(GAME_WIDTH / 2 - 220, 622, `▶ CONTINUE (CH. ${nextChapter})`, 0x22c55e, () => {
      this.scene.start('StoryModeScene', { view: 'play', chapterId: nextChapter });
    }, 260);

    this.makeMenuBtn(GAME_WIDTH / 2 + 50, 622, '👾 CHANGE HERO', 0xdb2777, () => {
      this.scene.start('CharacterSelectionScene', { returnTo: 'StoryModeScene' });
    }, 210);

    this.makeMenuBtn(GAME_WIDTH / 2 + 275, 622, '← BACK', 0x334155, () => {
      this.scene.start('MainMenuScene');
    }, 170);
  }

  makeMenuBtn(x, y, text, color, cb, w = 220) {
    const bg = this.add
      .rectangle(x, y, w, 48, color)
      .setStrokeStyle(2, 0xffffff, 0.45)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(x, y, text, {
        fontFamily: 'Nunito',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    bg.on('pointerdown', () => {
      audioManager.playUI('click');
      cb();
    });
  }

  createStoryGameplay() {
    const chapter = storyManager.getChapter(this.chapterId);
    const charId = progressManager.getSelectedCharacter();
    const charConfig = CHARACTERS[charId];

    this.crystalsCollected = 0;
    this.environmentManager = new EnvironmentManager(this, chapter.environment, this.sceneToken);
    audioManager.playMusic(`chapter_${chapter.id}`, this.sceneToken);

    this.player = createCharacter(this, 140, 470, charId, this.sceneToken);
    this.collectibleManager = new CollectibleManager(this, this.player, this.sceneToken);
    this.missionManager = new MissionManager(this, chapter.objectives);
    this.bossManager = new BossManager(this, this.player, this.sceneToken);

    this.chapterManager = new ChapterManager(
      this,
      this.player,
      this.collectibleManager,
      this.missionManager,
      this.bossManager,
      this.sceneToken
    );

    this.chapterManager.buildChapter(chapter.id, () => this.handleChapterComplete());

    this.physics.world.setBounds(0, -150, this.chapterManager.worldWidth, GAME_HEIGHT + 350);
    this.cameras.main.setBounds(0, 0, this.chapterManager.worldWidth, GAME_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1, -120, 40);

    this.emotionManager = new EmotionManager(this, this.player, this.sceneToken);
    this.abilityManager = new SpecialAbilityManager(this, this.player, this.sceneToken);
    this.abilityManager.onAbilityHit = (impact) => this.chapterManager.handleAbilityImpact(impact);
    this.movementController = new MovementController(this, this.player, this.abilityManager);

    this.pauseMenu = new PauseMenu(this, {
      onRestart: () => this.scene.restart({ view: 'play', chapterId: this.chapterId }),
      onMainMenu: () => this.scene.start('MainMenuScene')
    });

    this.hud = new GameHUD(this, {
      mode: 'story',
      characterConfig: charConfig,
      emotionManager: this.emotionManager,
      movementController: this.movementController,
      onPause: () => this.pauseMenu.open()
    });

    this.events.on('emotion:changed', (emoId) => {
      this.hud.updateEmotionHighlight(emoId);
      if (this.isOnline && socketMultiplayer.role === 'p1') {
        socketMultiplayer.sendEmotion(emoId);
      }
    });

    // Online 2-device co-op sync listener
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
          this.showIntroBanner([
            { speaker: 'Connection Paused', text: 'Partner disconnected! Waiting for them to reconnect...' }
          ]);
        }
      });
    }

    this.events.on('player:damaged', (hp) => {
      this.hud.updateHealth(hp);
      if (hp <= 0) {
        this.handleStoryDefeat();
      }
    });

    this.events.on('player:healed', (hp) => this.hud.updateHealth(hp));
    this.events.on('story:bossIntro', (chapId) => {
      this.showIntroBanner([storyManager.getBossIntroDialogue(chapId)]);
    });
    this.events.on('story:bossDefeated', (chapId) => {
      this.showIntroBanner([storyManager.getBossDefeatDialogue(chapId)]);
    });

    this.pauseKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.pKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);

    this.showIntroBanner(storyManager.getIntroDialogue(chapter.id, charId));
    this.refreshHUD();
  }

  showIntroBanner(lines) {
    if (!lines || lines.length === 0) return;
    let idx = 0;
    const banner = this.add.container(GAME_WIDTH / 2, 156).setScrollFactor(0).setDepth(130);
    const bg = this.add
      .rectangle(0, 0, 680, 82, 0x0f0a2a, 0.94)
      .setStrokeStyle(2, 0xfde047);
    const speaker = this.add
      .text(-320, -26, lines[0].speaker, {
        fontFamily: 'Fredoka',
        fontSize: '16px',
        color: '#fde047'
      });
    const text = this.add
      .text(-320, -2, lines[0].text, {
        fontFamily: 'Nunito',
        fontSize: '14px',
        color: '#f8fafc',
        wordWrap: { width: 545 }
      });
    const nextBtn = this.add
      .rectangle(282, 0, 84, 34, 0x22c55e)
      .setStrokeStyle(1.5, 0xffffff, 0.5)
      .setInteractive({ useHandCursor: true });
    const nextLbl = this.add
      .text(282, 0, 'NEXT ▶', {
        fontFamily: 'Nunito',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    banner.add([bg, speaker, text, nextBtn, nextLbl]);

    const advance = () => {
      idx += 1;
      if (idx < lines.length) {
        speaker.setText(lines[idx].speaker);
        text.setText(lines[idx].text);
        if (idx === lines.length - 1) nextLbl.setText('OK ✓');
      } else {
        timer.remove();
        banner.destroy();
      }
    };

    nextBtn.on('pointerdown', advance);
    const timer = this.time.addEvent({
      delay: 5200,
      repeat: lines.length - 1,
      callback: advance
    });
    this.events.once('shutdown', () => timer.remove());
  }

  showFloatingFXText(x, y, msg, color = '#fde047') {
    const txt = this.add
      .text(x, y - 28, msg, {
        fontFamily: 'Fredoka',
        fontSize: '16px',
        color,
        stroke: '#09061a',
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(110);
    this.tweens.add({
      targets: txt,
      y: y - 72,
      alpha: 0,
      duration: 900,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy()
    });
  }

  handleChapterComplete() {
    storyManager.markChapterComplete(this.chapterId, this.missionManager.getCompletedIds());
    webFX.triggerFlash('rgba(74, 222, 128, 0.35)');

    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScrollFactor(0).setDepth(180);
    const bg = this.add
      .rectangle(0, 0, 520, 270, 0x0f0a2a, 0.96)
      .setStrokeStyle(3, 0xfde047);
    const chapter = storyManager.getChapter(this.chapterId);
    const title = this.add
      .text(0, -82, `CHAPTER ${this.chapterId} COMPLETE!`, {
        fontFamily: 'Fredoka',
        fontSize: '34px',
        color: '#4ade80'
      })
      .setOrigin(0.5);
    const sub = this.add
      .text(0, -20, `Recovered: ${chapter.fragmentName}\nCrystals Collected: ${this.crystalsCollected}`, {
        fontFamily: 'Nunito',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center'
      })
      .setOrigin(0.5);

    const nextText = this.chapterId < 4 ? `▶ NEXT: CHAPTER ${this.chapterId + 1}` : '★ RESTORE EMOTION CORE!';
    const nextBtn = this.add
      .rectangle(0, 78, 300, 50, 0x22c55e)
      .setStrokeStyle(2, 0xffffff, 0.45)
      .setInteractive({ useHandCursor: true });
    const nextLbl = this.add
      .text(0, 78, nextText, {
        fontFamily: 'Fredoka',
        fontSize: '20px',
        color: '#ffffff'
      })
      .setOrigin(0.5);

    nextBtn.on('pointerdown', () => {
      audioManager.playUI('click');
      if (this.chapterId < 4) {
        this.scene.start('StoryModeScene', { view: 'play', chapterId: this.chapterId + 1 });
      } else {
        this.scene.start('VictoryScene', { characterId: progressManager.getSelectedCharacter() });
      }
    });

    card.add([bg, title, sub, nextBtn, nextLbl]);
    this.physics.world.pause();
  }

  handleStoryDefeat() {
    this.player.isDead = true;
    this.scene.start('GameOverScene', {
      mode: 'story',
      chapterId: this.chapterId,
      online: this.isOnline,
      score: this.crystalsCollected * 25,
      bestScore: progressManager.data.unlimited.highScore,
      distance: Math.floor(this.player.x / 14),
      stage: this.chapterId,
      collectibles: this.crystalsCollected,
      challengesCompleted: this.missionManager.getCompletedIds().length,
      isNewHigh: false
    });
  }

  refreshHUD() {
    const chapter = storyManager.getChapter(this.chapterId);
    this.hud.updateStoryStats({
      chapterTitle: `Ch.${chapter.id}: ${chapter.title}`,
      crystals: this.crystalsCollected,
      missions: this.missionManager.getMissions()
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

    this.environmentManager.update(delta, this.cameras.main.scrollX);
    this.chapterManager.update(time, delta, this.emotionManager.getEmotion());
    this.bossManager.update(time, delta, this.emotionManager.getEmotion());

    this.collectibleManager.update(time, -99999, (picked) => {
      if (picked.kind === 'crystal' || picked.kind === 'orb') {
        this.crystalsCollected += 1;
        this.missionManager.increment('collect_crystals', 1);
      }
      if (picked.extraData?.missionId) {
        this.missionManager.increment(picked.extraData.missionId, 1);
      }
      this.showFloatingFXText(picked.x, picked.y, `+${picked.points}`, '#67e8f9');
      this.refreshHUD();
    });

    // Fall pit safety respawn (loses 1 heart)
    if (this.player.y > GAME_HEIGHT + 90) {
      const damaged = this.player.takeDamage(0);
      if (this.player.health <= 0) {
        this.handleStoryDefeat();
        return;
      }
      if (damaged || this.player.health > 0) {
        const rp = this.chapterManager.respawnPoint;
        this.player.setPosition(rp.x, rp.y);
        this.player.body.setVelocity(0, 0);
      }
    }

    this.hud.updateAbility(this.abilityManager.getCooldownProgress());
    this.refreshHUD();

    // Sync shared monster position when P2 moves in Online Co-op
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
    if (this.unsubOnline) this.unsubOnline();
    audioManager.stopBossAudio();
    audioManager.stopAmbience();
    if (this.environmentManager) this.environmentManager.destroy();
    if (this.bossManager) this.bossManager.cleanup();
    if (this.collectibleManager) this.collectibleManager.destroyAll();
  }
}
