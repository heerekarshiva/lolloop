import { GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import audioManager from '../systems/AudioManager.js';
import appShell from './AppShell.js';

/**
 * In-game Pause Menu overlay:
 * Resume, Restart, Audio Settings, Controls, Main Menu.
 */
export default class PauseMenu {
  constructor(scene, { onResume, onRestart, onMainMenu, onPauseChange }) {
    this.scene = scene;
    this.onResume = onResume;
    this.onRestart = onRestart;
    this.onMainMenu = onMainMenu;
    this.onPauseChange = onPauseChange;
    this.frozen = false;
    this.isOpen = false;
    this.subPanel = null;

    this.container = scene.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(200)
      .setVisible(false);

    this.build();
  }

  build() {
    const s = this.scene;
    const backdrop = s.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050311, 0.72)
      .setInteractive();
    const card = s.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 420, 430, 0x130d30, 0.97)
      .setStrokeStyle(3, 0xa855f7);
    const title = s.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 165, 'GAME PAUSED', {
        fontFamily: 'Fredoka',
        fontSize: '34px',
        color: '#fde047'
      })
      .setOrigin(0.5);

    this.container.add([backdrop, card, title]);

    const buttons = [
      { label: '▶ Resume', color: 0x22c55e, cb: () => this.close() },
      { label: '↻ Restart', color: 0x3b82f6, cb: () => this.trigger(this.onRestart) },
      { label: '⚙ Settings', color: 0x8b5cf6, cb: () => appShell.openSettings() },
      { label: '🎮 How to Play', color: 0xf59e0b, cb: () => appShell.openHowToPlay() },
      { label: '🏠 Main Menu', color: 0xef4444, cb: () => this.trigger(this.onMainMenu) }
    ];

    buttons.forEach((b, idx) => {
      const y = GAME_HEIGHT / 2 - 90 + idx * 62;
      const bg = s.add
        .rectangle(GAME_WIDTH / 2, y, 290, 48, b.color)
        .setStrokeStyle(2, 0xffffff, 0.45)
        .setInteractive({ useHandCursor: true });
      const txt = s.add
        .text(GAME_WIDTH / 2, y, b.label, {
          fontFamily: 'Nunito',
          fontSize: '19px',
          fontStyle: 'bold',
          color: '#ffffff'
        })
        .setOrigin(0.5);
      bg.on('pointerdown', () => {
        audioManager.playUI('click');
        b.cb();
      });
      this.container.add([bg, txt]);
    });
  }

  /** Freeze EVERYTHING in the scene: physics, timers, tweens, animations, audio. */
  freeze() {
    if (this.frozen) return;
    this.frozen = true;
    const sc = this.scene;
    sc.physics.world.pause();
    sc.time.paused = true;
    sc.tweens.pauseAll();
    sc.anims.pauseAll();
    audioManager.pauseAll();
  }

  unfreeze() {
    if (!this.frozen) return;
    this.frozen = false;
    const sc = this.scene;
    sc.physics.world.resume();
    sc.time.paused = false;
    sc.tweens.resumeAll();
    sc.anims.resumeAll();
    audioManager.resumeAll();
  }

  /** local=false when the partner paused (online): no echo back */
  open(local = true) {
    if (this.isOpen) return;
    this.isOpen = true;
    this.container.setVisible(true);
    this.freeze();
    if (local && this.onPauseChange) this.onPauseChange(true);
  }

  close(local = true) {
    if (!this.isOpen) return;
    this.closeSubPanel();
    appShell.close();
    this.isOpen = false;
    this.container.setVisible(false);
    this.unfreeze();
    if (local && this.onPauseChange) this.onPauseChange(false);
    if (this.onResume) this.onResume();
  }

  /** Leave the pause menu because the scene is about to restart / change */
  trigger(cb) {
    this.closeSubPanel();
    appShell.close();
    this.isOpen = false;
    this.container.setVisible(false);
    this.unfreeze();
    if (cb) cb();
  }

  closeSubPanel() {
    if (this.subPanel) {
      this.subPanel.destroy();
      this.subPanel = null;
    }
  }

  openControls() {
    this.closeSubPanel();
    const s = this.scene;
    const panel = s.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setDepth(250);
    const bg = s.add
      .rectangle(0, 0, 560, 350, 0x0f0a2a, 0.97)
      .setStrokeStyle(3, 0x38bdf8);
    const title = s.add
      .text(0, -135, 'DUAL-PLAYER CONTROLS', {
        fontFamily: 'Fredoka',
        fontSize: '28px',
        color: '#38bdf8'
      })
      .setOrigin(0.5);
    const body = s.add
      .text(
        0,
        -10,
        [
          'PLAYER 1 — EMOTION CONTROLLER',
          '• 1 / Z : Angry    • 2 / X : Happy    • 3 / C : Scared',
          '• 4 / V : Sad      • 5 / B : Excited  (or click Emotion Bar)',
          '',
          'PLAYER 2 — MOVEMENT CONTROLLER',
          '• Left / Right Arrows (or A / D) : Move',
          '• Up Arrow / W / Space : Jump (Zippy: Double Jump)',
          '• Shift / Enter / E / K : Activate Special Ability'
        ].join('\n'),
        {
          fontFamily: 'Nunito',
          fontSize: '16px',
          lineSpacing: 8,
          color: '#e2e8f0',
          align: 'center'
        }
      )
      .setOrigin(0.5);

    const closeBg = s.add
      .rectangle(0, 128, 160, 42, 0x0ea5e9)
      .setStrokeStyle(2, 0xffffff, 0.4)
      .setInteractive({ useHandCursor: true });
    const closeTxt = s.add
      .text(0, 128, 'BACK', {
        fontFamily: 'Nunito',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    closeBg.on('pointerdown', () => {
      audioManager.playUI('back');
      this.closeSubPanel();
    });

    panel.add([bg, title, body, closeBg, closeTxt]);
    this.subPanel = panel;
  }
}
