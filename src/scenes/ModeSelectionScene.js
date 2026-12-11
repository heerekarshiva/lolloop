import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import audioManager from '../systems/AudioManager.js';
import progressManager from '../systems/ProgressManager.js';

export default class ModeSelectionScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ModeSelectionScene' });
  }

  create() {
    this.sceneToken = `mode_${Date.now()}`;
    audioManager.setSceneToken(this.sceneToken);
    audioManager.playMusic('menu', this.sceneToken);

    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_fantasy_sky');
    bg.setScale(Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height));
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x070416, 0.55);

    this.add
      .text(GAME_WIDTH / 2, 74, 'SELECT GAME MODE', {
        fontFamily: 'Fredoka',
        fontSize: '46px',
        color: '#fde047',
        stroke: '#1e1b4b',
        strokeThickness: 7
      })
      .setOrigin(0.5);

    this.createModeCard({
      x: GAME_WIDTH / 2 - 285,
      y: 365,
      badge: 'MODE A',
      title: 'STORY MODE',
      subtitle: 'Discover Emotionia. Restore the Emotion Core.',
      imgKey: 'bg_fantasy_island',
      borderColor: 0xa855f7,
      btnColor: 0x7c3aed,
      bullets: [
        '• 4 Handcrafted World Chapters',
        '• Emotion Switches, Color Gates & Puzzles',
        '• 4 Unique Boss Encounters',
        '• Full Ending Cinematic & Post-Credits'
      ],
      btnText: 'ENTER STORY MODE',
      onClick: () => this.scene.start('StoryModeScene', { view: 'menu' })
    });

    const u = progressManager.data.unlimited;
    this.createModeCard({
      x: GAME_WIDTH / 2 + 285,
      y: 365,
      badge: 'MODE B • ENDLESS',
      title: 'UNLIMITED MODE',
      subtitle: 'No Finish Line. Just Keep Playing!',
      imgKey: 'bg_crystal_cavern',
      borderColor: 0x38bdf8,
      btnColor: 0x0284c7,
      bullets: [
        '• Procedural Dynamic Platform Worlds',
        '• Rotating 4-Environment Adventure',
        '• Progressive Difficulty & Mini-Bosses',
        `• Your Best: ${u.highScore} pts (Stage ${u.highestStage})`
      ],
      btnText: 'ENTER UNLIMITED MODE',
      onClick: () => this.scene.start('UnlimitedModeScene', { view: 'menu' })
    });

    // Bottom navigation
    const charBtn = this.add
      .rectangle(GAME_WIDTH / 2 - 140, 650, 240, 46, 0xdb2777)
      .setStrokeStyle(2, 0xffffff, 0.4)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(GAME_WIDTH / 2 - 140, 650, '👾 Select Character', {
        fontFamily: 'Nunito',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    charBtn.on('pointerdown', () => {
      audioManager.playUI('click');
      this.scene.start('CharacterSelectionScene', { returnTo: 'ModeSelectionScene' });
    });

    const backBtn = this.add
      .rectangle(GAME_WIDTH / 2 + 140, 650, 200, 46, 0x334155)
      .setStrokeStyle(2, 0xffffff, 0.4)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(GAME_WIDTH / 2 + 140, 650, '← Main Menu', {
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

  createModeCard(cfg) {
    const g = this.add.container(cfg.x, cfg.y);
    const card = this.add
      .rectangle(0, 0, 510, 455, 0x110a28, 0.94)
      .setStrokeStyle(3, cfg.borderColor);
    const art = this.add.image(0, -110, cfg.imgKey).setDisplaySize(470, 175);
    const frame = this.add.rectangle(0, -110, 472, 177).setStrokeStyle(2, 0xffffff, 0.25);

    const badge = this.add
      .text(0, -210, cfg.badge, {
        fontFamily: 'Fredoka',
        fontSize: '15px',
        color: '#09061a',
        backgroundColor: '#fde047',
        padding: { x: 10, y: 3 }
      })
      .setOrigin(0.5);

    const title = this.add
      .text(0, 4, cfg.title, {
        fontFamily: 'Fredoka',
        fontSize: '32px',
        color: '#ffffff'
      })
      .setOrigin(0.5);

    const sub = this.add
      .text(0, 38, cfg.subtitle, {
        fontFamily: 'Nunito',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#93c5fd'
      })
      .setOrigin(0.5);

    const list = this.add
      .text(0, 108, cfg.bullets.join('\n'), {
        fontFamily: 'Nunito',
        fontSize: '15px',
        lineSpacing: 6,
        color: '#e2e8f0',
        align: 'center'
      })
      .setOrigin(0.5);

    const btn = this.add
      .rectangle(0, 185, 320, 50, cfg.btnColor)
      .setStrokeStyle(2, 0xffffff, 0.45)
      .setInteractive({ useHandCursor: true });
    const btnTxt = this.add
      .text(0, 185, cfg.btnText, {
        fontFamily: 'Fredoka',
        fontSize: '20px',
        color: '#ffffff'
      })
      .setOrigin(0.5);

    btn.on('pointerover', () => btn.setScale(1.04));
    btn.on('pointerout', () => btn.setScale(1));
    btn.on('pointerdown', () => {
      audioManager.playUI('click');
      cfg.onClick();
    });

    g.add([card, art, frame, badge, title, sub, list, btn, btnTxt]);
  }
}
