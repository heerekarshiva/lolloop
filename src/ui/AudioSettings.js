import Phaser from 'phaser';
import audioManager from '../systems/AudioManager.js';
import progressManager from '../systems/ProgressManager.js';

/**
 * Reusable interactive Phaser UI panel for Master, Music, SFX, Character Voice
 * volume controls, Mute All toggle, WebFX toggle, and optional Reset Progress.
 */
export default class AudioSettings {
  constructor(scene, x, y, options = {}) {
    this.scene = scene;
    this.container = scene.add.container(x, y).setDepth(options.depth || 220);
    this.onClose = options.onClose || null;
    this.allowReset = Boolean(options.allowReset);
    this.confirmingReset = false;

    this.build();
  }

  build() {
    const s = this.scene;
    const panel = s.add
      .rectangle(0, 0, 560, this.allowReset ? 470 : 400, 0x0f0a2a, 0.96)
      .setStrokeStyle(3, 0xa855f7);
    const title = s.add
      .text(0, this.allowReset ? -198 : -165, 'AUDIO & GAME SETTINGS', {
        fontFamily: 'Fredoka',
        fontSize: '28px',
        color: '#fde047'
      })
      .setOrigin(0.5);

    this.container.add([panel, title]);

    const settings = progressManager.getAudioSettings();
    const rows = [
      { key: 'master', label: 'Master Volume', value: settings.master },
      { key: 'music', label: 'Music Volume', value: settings.music },
      { key: 'sfx', label: 'Sound Effects', value: settings.sfx },
      { key: 'voice', label: 'Character Voice', value: settings.voice }
    ];

    const startY = this.allowReset ? -135 : -105;
    rows.forEach((row, idx) => {
      this.addSliderRow(row.key, row.label, row.value, startY + idx * 54);
    });

    // Mute All toggle
    const muteY = startY + 225;
    this.muteBtn = this.createToggleBtn(
      -130,
      muteY,
      settings.muted ? '🔇 Mute All: ON' : '🔊 Mute All: OFF',
      settings.muted ? 0xef4444 : 0x22c55e,
      () => {
        const cur = progressManager.getAudioSettings().muted;
        audioManager.updateSettings({ muted: !cur });
        const next = progressManager.getAudioSettings().muted;
        this.muteBtn.label.setText(next ? '🔇 Mute All: ON' : '🔊 Mute All: OFF');
        this.muteBtn.bg.setFillStyle(next ? 0xef4444 : 0x22c55e);
        audioManager.playUI('click');
      }
    );

    const webFxOn = progressManager.getSettings().webFx;
    this.webFxBtn = this.createToggleBtn(
      130,
      muteY,
      webFxOn ? '✨ Web FX: ON' : '✨ Web FX: OFF',
      webFxOn ? 0x8b5cf6 : 0x475569,
      () => {
        const cur = progressManager.getSettings().webFx;
        progressManager.updateSettings({ webFx: !cur });
        const next = progressManager.getSettings().webFx;
        this.webFxBtn.label.setText(next ? '✨ Web FX: ON' : '✨ Web FX: OFF');
        this.webFxBtn.bg.setFillStyle(next ? 0x8b5cf6 : 0x475569);
        audioManager.playUI('click');
      }
    );

    if (this.allowReset) {
      this.resetBtn = this.createToggleBtn(
        0,
        muteY + 60,
        '🗑 Reset Local Progress',
        0x7f1d1d,
        () => {
          audioManager.playUI('click');
          if (!this.confirmingReset) {
            this.confirmingReset = true;
            this.resetBtn.label.setText('⚠ Click Again to Confirm Reset');
            this.resetBtn.bg.setFillStyle(0xdc2626);
          } else {
            progressManager.resetProgress();
            this.confirmingReset = false;
            this.resetBtn.label.setText('✓ Progress Reset!');
            this.resetBtn.bg.setFillStyle(0x16a34a);
          }
        },
        310
      );
    }

    const closeY = this.allowReset ? 202 : 162;
    const closeBtn = this.createToggleBtn(0, closeY, 'DONE', 0x0ea5e9, () => {
      audioManager.playUI('back');
      if (this.onClose) this.onClose();
    }, 180);
    this.container.add(closeBtn.group);
  }

  addSliderRow(key, labelText, initialValue, y) {
    const s = this.scene;
    const label = s.add
      .text(-245, y, labelText, {
        fontFamily: 'Nunito',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#e2e8f0'
      })
      .setOrigin(0, 0.5);

    const barX = 40;
    const barW = 200;
    const track = s.add.rectangle(barX, y, barW, 12, 0x1e293b).setStrokeStyle(1.5, 0x475569);
    const fill = s.add
      .rectangle(barX - barW / 2, y, barW * initialValue, 12, 0x38bdf8)
      .setOrigin(0, 0.5);
    const pctText = s.add
      .text(barX + barW / 2 + 22, y, `${Math.round(initialValue * 100)}%`, {
        fontFamily: 'Nunito',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#bae6fd'
      })
      .setOrigin(0, 0.5);

    const minusBtn = this.createMiniStep(barX - barW / 2 - 24, y, '-', () => {
      const cur = progressManager.getAudioSettings()[key];
      const next = Math.max(0, Math.round((cur - 0.1) * 10) / 10);
      audioManager.updateSettings({ [key]: next });
      fill.width = barW * next;
      pctText.setText(`${Math.round(next * 100)}%`);
      audioManager.playUI('click');
    });

    const plusBtn = this.createMiniStep(barX + barW / 2 + 78, y, '+', () => {
      const cur = progressManager.getAudioSettings()[key];
      const next = Math.min(1, Math.round((cur + 0.1) * 10) / 10);
      audioManager.updateSettings({ [key]: next });
      fill.width = barW * next;
      pctText.setText(`${Math.round(next * 100)}%`);
      audioManager.playUI('click');
    });

    track.setInteractive({ useHandCursor: true }).on('pointerdown', (pointer) => {
      const localX = Phaser.Math.Clamp(
        pointer.x - (this.container.x + (barX - barW / 2)),
        0,
        barW
      );
      const next = Math.round((localX / barW) * 20) / 20;
      audioManager.updateSettings({ [key]: next });
      fill.width = barW * next;
      pctText.setText(`${Math.round(next * 100)}%`);
      audioManager.playUI('click');
    });

    this.container.add([label, track, fill, pctText, minusBtn, plusBtn]);
  }

  createMiniStep(x, y, txt, onClick) {
    const s = this.scene;
    const btn = s.add.container(x, y);
    const bg = s.add
      .circle(0, 0, 14, 0x334155)
      .setStrokeStyle(1.5, 0x94a3b8)
      .setInteractive({ useHandCursor: true });
    const label = s.add
      .text(0, -1, txt, { fontFamily: 'Fredoka', fontSize: '18px', color: '#ffffff' })
      .setOrigin(0.5);
    bg.on('pointerdown', onClick);
    btn.add([bg, label]);
    return btn;
  }

  createToggleBtn(x, y, text, color, onClick, width = 230) {
    const s = this.scene;
    const group = s.add.container(x, y);
    const bg = s.add
      .rectangle(0, 0, width, 42, color)
      .setStrokeStyle(2, 0xffffff, 0.35)
      .setInteractive({ useHandCursor: true });
    const label = s.add
      .text(0, 0, text, {
        fontFamily: 'Nunito',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    bg.on('pointerdown', onClick);
    group.add([bg, label]);
    this.container.add(group);
    return { group, bg, label };
  }

  destroy() {
    this.container.destroy();
  }
}
