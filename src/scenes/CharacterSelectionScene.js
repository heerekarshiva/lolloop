import Phaser from 'phaser';
import { CHARACTERS, CHARACTER_ORDER, GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import audioManager from '../systems/AudioManager.js';
import progressManager from '../systems/ProgressManager.js';
import webFX from '../systems/WebFXManager.js';

export default class CharacterSelectionScene extends Phaser.Scene {
  constructor() {
    super({ key: 'CharacterSelectionScene' });
  }

  init(data) {
    this.returnTo = data?.returnTo || 'MainMenuScene';
  }

  create() {
    this.sceneToken = `chars_${Date.now()}`;
    audioManager.setSceneToken(this.sceneToken);
    audioManager.playMusic('menu', this.sceneToken);

    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_character_select');
    bg.setScale(Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height));
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x060414, 0.55);

    this.add
      .text(GAME_WIDTH / 2, 62, 'CHOOSE YOUR MONSTER', {
        fontFamily: 'Fredoka',
        fontSize: '46px',
        color: '#fde047',
        stroke: '#1e1b4b',
        strokeThickness: 8
      })
      .setOrigin(0.5);

    this.cards = {};
    this.selectedId = progressManager.getSelectedCharacter();

    CHARACTER_ORDER.forEach((charId, idx) => {
      const cfg = CHARACTERS[charId];
      const x = GAME_WIDTH / 2 + (idx - 1) * 380;
      const y = 360;
      this.cards[charId] = this.buildCharacterCard(x, y, cfg);
    });

    this.refreshSelection();

    const confirmBtn = this.add
      .rectangle(GAME_WIDTH / 2 + 120, 648, 250, 52, 0x22c55e)
      .setStrokeStyle(3, 0xffffff, 0.5)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(GAME_WIDTH / 2 + 120, 648, '✓ CONFIRM HERO', {
        fontFamily: 'Fredoka',
        fontSize: '21px',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    confirmBtn.on('pointerdown', () => {
      progressManager.setSelectedCharacter(this.selectedId);
      audioManager.playUI('click');
      this.scene.start(this.returnTo);
    });

    const backBtn = this.add
      .rectangle(GAME_WIDTH / 2 - 140, 648, 200, 52, 0x334155)
      .setStrokeStyle(2, 0xffffff, 0.4)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(GAME_WIDTH / 2 - 140, 648, '← BACK', {
        fontFamily: 'Fredoka',
        fontSize: '20px',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    backBtn.on('pointerdown', () => {
      audioManager.playUI('back');
      this.scene.start(this.returnTo);
    });
  }

  buildCharacterCard(x, y, cfg) {
    const container = this.add.container(x, y);
    const bg = this.add
      .rectangle(0, 0, 340, 455, 0x100926, 0.92)
      .setStrokeStyle(3, cfg.primaryColor)
      .setInteractive({ useHandCursor: true });

    const portrait = this.add.image(0, -125, `portrait_${cfg.id}`).setDisplaySize(170, 170);
    this.tweens.add({
      targets: portrait,
      y: -135,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    const name = this.add
      .text(0, -24, cfg.name.toUpperCase(), {
        fontFamily: 'Fredoka',
        fontSize: '30px',
        color: cfg.accentHex
      })
      .setOrigin(0.5);

    const title = this.add
      .text(0, 8, cfg.title, {
        fontFamily: 'Nunito',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f8fafc'
      })
      .setOrigin(0.5);

    const pers = this.add
      .text(0, 38, cfg.personality, {
        fontFamily: 'Nunito',
        fontSize: '13px',
        color: '#cbd5e1',
        align: 'center',
        wordWrap: { width: 300 }
      })
      .setOrigin(0.5);

    const abilityBox = this.add
      .rectangle(0, 96, 300, 66, 0x1e1b4b, 0.9)
      .setStrokeStyle(2, cfg.secondaryColor, 0.6);
    const abilityTxt = this.add
      .text(0, 96, `⚡ ${cfg.abilityName}\n${cfg.abilityDesc}`, {
        fontFamily: 'Nunito',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#bae6fd',
        align: 'center',
        wordWrap: { width: 280 }
      })
      .setOrigin(0.5);

    const traits = this.add
      .text(0, 152, cfg.badges.map((b) => `★ ${b}`).join(' • '), {
        fontFamily: 'Nunito',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde047',
        align: 'center',
        wordWrap: { width: 300 }
      })
      .setOrigin(0.5);

    const statusBadge = this.add
      .text(0, 194, 'CLICK TO SELECT', {
        fontFamily: 'Fredoka',
        fontSize: '17px',
        color: '#ffffff',
        backgroundColor: '#334155',
        padding: { x: 18, y: 6 }
      })
      .setOrigin(0.5);

    bg.on('pointerdown', () => {
      this.selectedId = cfg.id;
      progressManager.setSelectedCharacter(cfg.id);
      audioManager.unlock();
      audioManager.playEmotionVoice(cfg.id, 'happy', this.sceneToken);
      webFX.triggerRipple(cfg.accentHex, x / GAME_WIDTH, 0.45);
      this.refreshSelection();
    });

    container.add([bg, portrait, name, title, pers, abilityBox, abilityTxt, traits, statusBadge]);
    return { container, bg, statusBadge, cfg };
  }

  refreshSelection() {
    for (const [id, entry] of Object.entries(this.cards)) {
      const active = id === this.selectedId;
      entry.bg.setStrokeStyle(active ? 5 : 2, active ? 0xfde047 : entry.cfg.primaryColor);
      entry.container.setScale(active ? 1.03 : 0.97);
      entry.statusBadge.setText(active ? '✓ SELECTED' : 'CLICK TO SELECT');
      entry.statusBadge.setBackgroundColor(active ? '#16a34a' : '#334155');
    }
  }
}
