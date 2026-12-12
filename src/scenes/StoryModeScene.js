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
import OnlineSync from '../multiplayer/OnlineSync.js';
import appShell from '../ui/AppShell.js';

export default class StoryModeScene extends Phaser.Scene {
  constructor() {
    super({ key: 'StoryModeScene' });
  }

  init(data) {
    this.view = data?.view || 'menu';
    this.chapterId = data?.chapterId || progressManager.getNextPlayableChapter();
    this.isOnline = Boolean(data?.online) && socketMultiplayer.mode === 'online';
    this.endState = null;
  }

  create() {
    this.cleaned = false;
    this.partnerOffline = false;
    this.offlineBanner = null;
    this.sceneToken = `story_${this.view}_${this.chapterId}_${Date.now()}`;
    audioManager.setSceneToken(this.sceneToken);
    audioManager.stopBossAudio();
    this.events.once('shutdown', () => this.cleanupScene());
    this.events.once('destroy', () => this.cleanupScene());

    if (this.view === 'menu') {
      appShell.onGameplayEnd();
      this.createChapterMenu();
    } else {
      appShell.onGameplayStart();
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
      .text(GAME_WIDTH / 2, 54, 'STORY MODE — SAVE THE CRINGEVERSE', {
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
        'The Skibidi Chaos Lord stole the 5 Emotion Crystals. Two players. One monster. Zero chill.',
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
    // Online: BOTH players must see the room's monster, not their own saved hero
    const roomHero = this.isOnline ? socketMultiplayer.roomMeta?.characterId : null;
    const charId = CHARACTERS[roomHero] ? roomHero : progressManager.getSelectedCharacter();
    this.heroId = charId;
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

    this.chapterManager.buildChapter(chapter.id, () => {
      if (this.online && this.online.isGuest) return; // host decides; guest gets a net event
      this.handleChapterComplete();
    });

    this.physics.world.setBounds(0, -150, this.chapterManager.worldWidth, GAME_HEIGHT + 350);
    this.cameras.main.setBounds(0, 0, this.chapterManager.worldWidth, GAME_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1, -120, 40);

    this.emotionManager = new EmotionManager(this, this.player, this.sceneToken);
    this.abilityManager = new SpecialAbilityManager(this, this.player, this.sceneToken);
    this.abilityManager.onAbilityHit = (impact) => this.chapterManager.handleAbilityImpact(impact);
    this.movementController = new MovementController(this, this.player, this.abilityManager);

    this.pauseMenu = new PauseMenu(this, {
      onRestart: () => this.restartLevel(true),
      onMainMenu: () => this.goHome(true),
      onPauseChange: (paused) => {
        if (this.isOnline) this.online?.sendEvent('pause', { paused });
      }
    });

    this.hud = new GameHUD(this, {
      mode: 'story',
      characterConfig: charConfig,
      emotionManager: this.emotionManager,
      movementController: this.movementController,
      onPause: () => this.pauseMenu.open(),
      role: this.isOnline ? socketMultiplayer.role : null
    });

    this.events.on('emotion:changed', (emoId, _cfg, fromRemote) => {
      this.hud.updateEmotionHighlight(emoId);
      const nowT = this.time.now;
      this.emoFlips = (this.emoFlips || []).filter((t) => nowT - t < 2500).concat(nowT);
      if (this.emoFlips.length >= 4) this.monsterSay('Two brains, one monster, zero coordination.', '#fde68a');
      if (this.isOnline && socketMultiplayer.role === 'p1' && !fromRemote) {
        this.online?.noteLocalEmotion(emoId);
      }
    });

    // Online 2-device co-op: ONE shared monster. P2 (Body) hosts the sim, P1 (Emotion) steers emotions.
    if (this.isOnline) {
      this.online = new OnlineSync(this, {
        onEvent: (type, data) => this.onNetEvent(type, data),
        onPartnerLeft: () => this.setPartnerOffline(true),
        onPartnerBack: () => this.setPartnerOffline(false),
        onGuestState: (t) => {
          if (typeof t.cr === 'number' && t.cr !== this.crystalsCollected) {
            this.crystalsCollected = t.cr;
            this.refreshHUD();
          }
        }
      });
    }

    this.events.on('player:damaged', (hp) => {
      this.hud.updateHealth(hp);
      if (hp <= 0 && !(this.online && this.online.isGuest)) {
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
    this.time.delayedCall(600, () => this.monsterSay('Bro, we are NOT ready for this.'));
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

  /** Short funny speech bubble above the monster (rate limited so it never spams the screen). */
  monsterSay(msg, color = '#fff7ed') {
    const now = this.time.now;
    if (now - (this.lastSayAt || -9999) < 4500 || !this.player) return;
    this.lastSayAt = now;
    const t = this.add
      .text(this.player.x, this.player.y - 76, msg, {
        fontFamily: 'Fredoka', fontSize: '17px', color: '#1e1b4b', backgroundColor: color,
        padding: { x: 10, y: 5 }, align: 'center', wordWrap: { width: 240 }
      })
      .setOrigin(0.5)
      .setDepth(140);
    this.tweens.add({
      targets: t, y: t.y - 26, alpha: 0, delay: 1500, duration: 900,
      onComplete: () => t.destroy()
    });
    this.events.once('shutdown', () => t.destroy());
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

  handleChapterComplete(fromNet = false) {
    if (this.endState) return;
    this.endState = 'complete';
    if (this.isOnline && !fromNet) this.online?.sendEvent('complete', { crystals: this.crystalsCollected });
    storyManager.markChapterComplete(this.chapterId, this.missionManager.getCompletedIds());
    webFX.triggerFlash('rgba(74, 222, 128, 0.35)');
    audioManager.playUI('click');

    const card = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setScrollFactor(0).setDepth(180);
    const chapter = storyManager.getChapter(this.chapterId);
    const bg = this.add.rectangle(0, 0, 640, 360, 0x0f0a2a, 0.97).setStrokeStyle(4, 0xfde047);
    const title = this.add
      .text(0, -140, 'WE COOKED!', { fontFamily: 'Fredoka', fontSize: '46px', color: '#4ade80', stroke: '#052e16', strokeThickness: 7 })
      .setOrigin(0.5);
    const sub = this.add
      .text(0, -84, `Chapter ${this.chapterId} complete — ${chapter.fragmentName} recovered!`, {
        fontFamily: 'Nunito', fontSize: '18px', fontStyle: 'bold', color: '#f8fafc'
      })
      .setOrigin(0.5);
    const crystals = this.crystalsCollected;
    const lines = this.isOnline
      ? [`💎 Crystals (team): ${crystals}`, `🧠 P1 Emotion Master  •  💪 P2 Body Master`, `🤝 Team score: ${crystals * 25}`]
      : [`💎 Crystals collected: ${crystals}`, `🏆 Score: ${crystals * 25}`];
    const stats = this.add
      .text(0, -22, lines.join('\n'), { fontFamily: 'Nunito', fontSize: '17px', fontStyle: 'bold', color: '#fde68a', align: 'center', lineSpacing: 6 })
      .setOrigin(0.5);

    const mkBtn = (x, y, w, label, color, cb, disabled = false) => {
      const r = this.add.rectangle(x, y, w, 48, color, disabled ? 0.4 : 1).setStrokeStyle(2, 0xffffff, 0.45);
      const t = this.add.text(x, y, label, { fontFamily: 'Fredoka', fontSize: '18px', color: '#fff' }).setOrigin(0.5);
      if (!disabled) {
        r.setInteractive({ useHandCursor: true });
        r.on('pointerover', () => r.setScale(1.04));
        r.on('pointerout', () => r.setScale(1));
        r.on('pointerdown', () => {
          audioManager.playUI('click');
          cb();
        });
      }
      card.add([r, t]);
    };

    const isLast = this.chapterId >= 4;
    mkBtn(-200, 70, 190, '↻ Replay', 0x3b82f6, () => this.restartLevel(true));
    mkBtn(
      30, 70, 220,
      isLast ? '★ Finish Game' : `▶ Next: Ch.${this.chapterId + 1}`,
      0x22c55e,
      () => this.goNext(true)
    );
    mkBtn(235, 70, 150, '🏠 Home', 0xef4444, () => this.goHome(true));
    if (this.isOnline) {
      const note = this.add
        .text(0, 128, 'Either player can press a button — your partner follows automatically.', {
          fontFamily: 'Nunito', fontSize: '13px', color: '#cbd5e1'
        })
        .setOrigin(0.5);
      card.add(note);
    }
    card.add([title, sub, stats]);
    card.addAt(bg, 0);
    this.endCard = card;
    this.physics.world.pause();
  }

  /** Restart the CURRENT level from scratch: position, collectibles, timers, abilities, score. */
  restartLevel(broadcast = true) {
    if (this.isOnline && broadcast) this.online?.sendEvent('restart', {});
    this.pauseMenu?.trigger?.();
    this.scene.restart({ view: 'play', chapterId: this.chapterId, online: this.isOnline });
  }

  goNext(broadcast = true) {
    const target = Math.min(4, this.chapterId + 1);
    if (this.isOnline && broadcast) this.online?.sendEvent('next', { chapterId: target, finish: this.chapterId >= 4 });
    this.pauseMenu?.trigger?.();
    if (this.chapterId >= 4) {
      this.scene.start('VictoryScene', { characterId: progressManager.getSelectedCharacter() });
    } else {
      this.scene.start('StoryModeScene', { view: 'play', chapterId: target, online: this.isOnline });
    }
  }

  goHome(broadcast = true) {
    if (this.isOnline) {
      if (broadcast) this.online?.sendEvent('home', {});
      socketMultiplayer.leaveRoom();
    }
    this.pauseMenu?.trigger?.();
    this.scene.start('MainMenuScene');
  }

  onNetEvent(type, data) {
    if (!this.sys || !this.sys.isActive()) return;
    if (type === 'pause') {
      if (data.paused) this.pauseMenu.open(false);
      else this.pauseMenu.close(false);
    } else if (type === 'restart') {
      this.restartLevel(false);
    } else if (type === 'next') {
      this.goNext(false);
    } else if (type === 'home') {
      appShell.toast('Your partner left the game.');
      socketMultiplayer.leaveRoom();
      this.pauseMenu?.trigger?.();
      this.scene.start('MainMenuScene');
    } else if (type === 'complete') {
      if (typeof data.crystals === 'number') this.crystalsCollected = data.crystals;
      this.handleChapterComplete(true);
    } else if (type === 'defeat') {
      this.handleStoryDefeat(true);
    }
  }

  setPartnerOffline(offline) {
    this.partnerOffline = offline;
    if (offline) {
      this.physics.world.pause();
      if (!this.offlineBanner) {
        this.offlineBanner = this.add
          .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '🔌 Partner disconnected\nWaiting for them to come back…', {
            fontFamily: 'Fredoka', fontSize: '30px', color: '#fde047', align: 'center',
            backgroundColor: '#0b071dee', padding: { x: 26, y: 18 }
          })
          .setOrigin(0.5)
          .setScrollFactor(0)
          .setDepth(300);
      }
    } else {
      if (!this.pauseMenu.isOpen && !this.endState) this.physics.world.resume();
      this.offlineBanner?.destroy();
      this.offlineBanner = null;
      appShell.toast('Partner is back — let’s go!');
    }
  }

  handleStoryDefeat(fromNet = false) {
    if (this.endState) return;
    this.endState = 'defeat';
    if (this.isOnline && !fromNet) this.online?.sendEvent('defeat', {});
    this.player.isDead = true;
    this.pauseMenu?.trigger?.();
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
      if (this.endState) return;
      if (this.pauseMenu.isOpen) this.pauseMenu.close();
      else this.pauseMenu.open();
    }

    if (this.pauseMenu.isOpen || this.player.isDead || this.endState) return;
    if (this.partnerOffline) return;

    const guest = Boolean(this.online && this.online.isGuest);
    const host = Boolean(this.online && this.online.isHost);
    if (!host) this.emotionManager.update(); // online Body Master can't change emotions
    if (!guest) this.movementController.update(delta); // online Emotion Master can't move the body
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
      if (this.crystalsCollected > 0 && this.crystalsCollected % 5 === 0) this.monsterSay('ABSOLUTE CINEMA!', '#bbf7d0');
      this.refreshHUD();
    });

    // Fall pit safety respawn (loses 1 heart) — host/solo only; guest mirrors the host
    if (!guest && this.player.y > GAME_HEIGHT + 90) {
      const damaged = this.player.takeDamage(0);
      if (this.player.health <= 0) {
        this.handleStoryDefeat();
        return;
      }
      if (damaged || this.player.health > 0) {
        this.monsterSay('NAHHH! That was personal.', '#fecdd3');
        const rp = this.chapterManager.respawnPoint;
        this.player.setPosition(rp.x, rp.y);
        this.player.body.setVelocity(0, 0);
      }
    }

    this.hud.updateAbility(this.abilityManager.getCooldownProgress());
    this.refreshHUD();

    if (this.online) this.online.update(delta, { cr: this.crystalsCollected });
  }

  cleanupScene() {
    if (this.cleaned) return;
    this.cleaned = true;
    if (this.online) this.online.destroy();
    try {
      this.pauseMenu?.unfreeze?.();
      this.time.paused = false;
    } catch {}
    // custom listeners survive scene.restart(): remove them to avoid duplicates
    ['emotion:changed', 'player:damaged', 'player:healed', 'story:bossIntro', 'story:bossDefeated'].forEach((e) => this.events.off(e));
    audioManager.stopBossAudio();
    audioManager.stopAmbience();
    if (this.environmentManager) this.environmentManager.destroy();
    if (this.bossManager) this.bossManager.cleanup();
    if (this.collectibleManager) this.collectibleManager.destroyAll();
  }
}
