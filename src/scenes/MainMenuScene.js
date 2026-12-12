import Phaser from 'phaser';
import { CHARACTERS, GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import audioManager from '../systems/AudioManager.js';
import progressManager from '../systems/ProgressManager.js';
import webFX from '../systems/WebFXManager.js';
import AudioSettings from '../ui/AudioSettings.js';
import appShell from '../ui/AppShell.js';

export default class MainMenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MainMenuScene' });
  }

  create() {
    this.sceneToken = `menu_${Date.now()}`;
    audioManager.setSceneToken(this.sceneToken);
    audioManager.stopBossAudio();
    audioManager.stopAmbience();
    webFX.setEmotionAura('happy');

    this.modal = null;
    appShell.onGameplayEnd();

    // Scenic backdrop
    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_emotion_portal');
    bg.setScale(Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height));
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x070416, 0.5);

    // Subtle magical sparkle particles in background
    this.sparkles = [];
    for (let i = 0; i < 16; i++) {
      const sp = this.add.circle(
        Math.random() * GAME_WIDTH,
        Math.random() * GAME_HEIGHT,
        2 + Math.random() * 2.5,
        i % 2 === 0 ? 0xfde047 : 0x38bdf8,
        0.55
      );
      sp.vy = -12 - Math.random() * 16;
      this.sparkles.push(sp);
    }

    // Floating character trio showcase
    const trio = [
      { id: 'bloby', x: 185, y: 485, delay: 0 },
      { id: 'grumbo', x: 1095, y: 485, delay: 400 },
      { id: 'zippy', x: 225, y: 205, delay: 200 }
    ];
    trio.forEach((m) => {
      if (this.textures.exists(`portrait_${m.id}`)) {
        const img = this.add.image(m.x, m.y, `portrait_${m.id}`).setDisplaySize(160, 160);
        this.tweens.add({
          targets: img,
          y: m.y - 16,
          duration: 1600,
          delay: m.delay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut'
        });
      }
    });

    // Logo Title
    this.add
      .text(GAME_WIDTH / 2, 92, 'EMOTION MONSTER', {
        fontFamily: 'Fredoka',
        fontSize: '66px',
        color: '#fde047',
        stroke: '#3b0764',
        strokeThickness: 10
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 150, 'Welcome to the CRINGEVERSE — two players, one monster, zero chill.', {
        fontFamily: 'Nunito',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#e0f2fe'
      })
      .setOrigin(0.5);

    // Selected hero & stats chip
    const selectedId = progressManager.getSelectedCharacter();
    const hero = CHARACTERS[selectedId];
    const uStats = progressManager.data.unlimited;
    this.add
      .text(
        GAME_WIDTH / 2,
        192,
        `Active Hero: ${hero.name} (${hero.abilityName})  •  Best Unlimited Score: ${uStats.highScore}`,
        {
          fontFamily: 'Nunito',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#f9a8d4',
          backgroundColor: '#09061acc',
          padding: { x: 14, y: 6 }
        }
      )
      .setOrigin(0.5);

    // Primary Menu Buttons
    const buttons = [
      {
        label: '📖 PLAY STORY MODE',
        sub: '4 Chapters • Restoring the Emotion Core',
        color: 0x7c3aed,
        y: 262,
        cb: () => this.scene.start('StoryModeScene', { view: 'menu' })
      },
      {
        label: '♾ PLAY UNLIMITED MODE',
        sub: 'Endless Procedural Worlds • High Scores & Mini-Bosses',
        color: 0x0284c7,
        y: 340,
        cb: () => this.scene.start('UnlimitedModeScene', { view: 'menu' })
      },
      {
        label: '🌐 ONLINE CO-OP ROOM (SHARE LINK)',
        sub: 'Create or Join a Room Link to Play Together Across 2 Devices',
        color: 0x16a34a,
        y: 418,
        cb: () => this.scene.start('RoomLobbyScene', { action: 'menu' })
      }
    ];

    buttons.forEach((b) => this.makeBigBtn(GAME_WIDTH / 2, b.y, b.label, b.sub, b.color, b.cb));

    // Secondary row: Mode Compare | Characters | Settings | Credits
    this.makeSmallBtn(GAME_WIDTH / 2 - 270, 514, '🎮 Modes', 0x6366f1, () => {
      this.scene.start('ModeSelectionScene');
    }, 165);
    this.makeSmallBtn(GAME_WIDTH / 2 - 90, 514, '👾 Characters', 0xdb2777, () => {
      this.scene.start('CharacterSelectionScene', { returnTo: 'MainMenuScene' });
    }, 170);
    this.makeSmallBtn(GAME_WIDTH / 2 + 90, 514, '⚙ Settings', 0x475569, () => appShell.openSettings(), 165);
    this.makeSmallBtn(GAME_WIDTH / 2 + 270, 514, '⛶ Fullscreen', 0xd97706, () => appShell.toggleFullscreen(), 165);
    this.makeSmallBtn(GAME_WIDTH / 2 - 90, 574, '❓ How to Play', 0x0ea5e9, () => appShell.openHowToPlay(), 170);
    this.makeSmallBtn(GAME_WIDTH / 2 + 90, 574, '★ About / Contact', 0xa855f7, () => appShell.openAbout(), 170);

    // Footer control primer
    this.add
      .text(
        GAME_WIDTH / 2,
        650,
        'Dual-Player Co-op: Player 1 Controls Emotions (1–5 / Z–B)  •  Player 2 Moves & Uses Abilities (Arrows/WASD + Space/Shift/E)',
        {
          fontFamily: 'Nunito',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#cbd5e1',
          backgroundColor: '#09061acc',
          padding: { x: 16, y: 8 }
        }
      )
      .setOrigin(0.5);
  }

  update(_time, delta) {
    const dt = delta / 1000;
    for (const sp of this.sparkles) {
      sp.y += sp.vy * dt;
      if (sp.y < -10) {
        sp.y = GAME_HEIGHT + 10;
        sp.x = Math.random() * GAME_WIDTH;
      }
    }
  }

  makeBigBtn(x, y, label, sub, color, onClick) {
    const bg = this.add
      .rectangle(x, y, 490, 66, color, 0.95)
      .setStrokeStyle(3, 0xffffff, 0.45)
      .setInteractive({ useHandCursor: true });
    const title = this.add
      .text(x, y - 10, label, {
        fontFamily: 'Fredoka',
        fontSize: '23px',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    const subTxt = this.add
      .text(x, y + 16, sub, {
        fontFamily: 'Nunito',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e2e8f0'
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => {
      bg.setScale(1.03);
      audioManager.playUI('hover');
    });
    bg.on('pointerout', () => bg.setScale(1));
    bg.on('pointerdown', () => {
      audioManager.unlock();
      audioManager.playUI('click');
      onClick();
    });
    return { bg, title, subTxt };
  }

  makeSmallBtn(x, y, label, color, onClick, w = 170) {
    const bg = this.add
      .rectangle(x, y, w, 48, color, 0.94)
      .setStrokeStyle(2, 0xffffff, 0.4)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(x, y, label, {
        fontFamily: 'Nunito',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => bg.setScale(1.04));
    bg.on('pointerout', () => bg.setScale(1));
    bg.on('pointerdown', () => {
      audioManager.unlock();
      audioManager.playUI('click');
      onClick();
    });
  }

  openSettings() {
    this.closeModal();
    this.modal = new AudioSettings(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, {
      depth: 220,
      allowReset: true,
      onClose: () => this.closeModal()
    });
  }

  openCredits() {
    this.closeModal();
    const box = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setDepth(220);
    const bg = this.add.rectangle(0, 0, 560, 380, 0x0f0a2a, 0.96).setStrokeStyle(3, 0xfde047);
    const title = this.add
      .text(0, -146, 'EMOTION MONSTER CREDITS', {
        fontFamily: 'Fredoka',
        fontSize: '30px',
        color: '#fde047'
      })
      .setOrigin(0.5);
    const text = this.add
      .text(
        0,
        -12,
        [
          'Original Characters: Bloby, Grumbo & Zippy',
          'Engine: Phaser 3 + Vite + Socket.IO Online Rooms',
          'Game Design: Dual-Player Cooperative Platformer',
          'Story Mode: 4 Realms & The Lost Emotion Core',
          'Unlimited Adventure Mode: Endless Procedural Worlds',
          '',
          'Thank you for playing Emotion Monster!'
        ].join('\n'),
        {
          fontFamily: 'Nunito',
          fontSize: '17px',
          lineSpacing: 9,
          color: '#e2e8f0',
          align: 'center'
        }
      )
      .setOrigin(0.5);
    const closeBg = this.add
      .rectangle(0, 140, 160, 42, 0x0ea5e9)
      .setStrokeStyle(2, 0xffffff, 0.4)
      .setInteractive({ useHandCursor: true });
    const closeTxt = this.add
      .text(0, 140, 'CLOSE', {
        fontFamily: 'Nunito',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    closeBg.on('pointerdown', () => {
      audioManager.playUI('back');
      this.closeModal();
    });
    box.add([bg, title, text, closeBg, closeTxt]);
    this.modal = box;
  }

  closeModal() {
    if (this.modal) {
      this.modal.destroy();
      this.modal = null;
    }
  }
}
