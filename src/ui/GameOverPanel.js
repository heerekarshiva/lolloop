import audioManager from '../systems/AudioManager.js';

/**
 * Reusable Game Over summary panel displaying run stats and immediate replay/menu buttons.
 */
export default class GameOverPanel {
  constructor(scene, x, y, stats, { onRestart, onMainMenu }) {
    this.scene = scene;
    this.container = scene.add.container(x, y);

    const card = scene.add
      .rectangle(0, 0, 560, 440, 0x100926, 0.95)
      .setStrokeStyle(3, 0xff4d6d);

    const isStory = stats.mode === 'story';
    const title = scene.add
      .text(0, -172, isStory ? 'SKILL ISSUE DETECTED' : stats.isNewHigh ? 'NEW HIGH SCORE!' : 'ADVENTURE ENDED', {
        fontFamily: 'Fredoka',
        fontSize: '36px',
        color: !isStory && stats.isNewHigh ? '#fde047' : '#ff4d6d'
      })
      .setOrigin(0.5);

    // Funny monster reaction
    const heroId = (scene.registry && scene.registry.get('heroId')) || null;
    const key = ['bloby', 'grumbo', 'zippy'].map((i) => `portrait_${i}`).find((k) => k === `portrait_${heroId}`) || 'portrait_bloby';
    let react = null;
    if (scene.textures.exists(key)) {
      react = scene.add.image(0, -118, key).setDisplaySize(84, 84).setTint(0xffb4b4);
      scene.tweens.add({ targets: react, angle: { from: -9, to: 9 }, duration: 110, yoyo: true, repeat: -1 });
      scene.tweens.add({ targets: react, y: -126, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const quip = scene.add
      .text(0, -62, isStory ? '“NAHHH! That was personal.”' : '“Skill issue detected.”', {
        fontFamily: 'Fredoka', fontSize: '18px', color: '#fecdd3'
      })
      .setOrigin(0.5);

    const lines = isStory
      ? [
          `Chapter Reached: Chapter ${stats.chapterId || 1}`,
          `Crystals Collected: ${stats.collectibles}`,
          `Objectives Completed: ${stats.challengesCompleted || 0}`,
          `Distance Travelled: ${stats.distance} m`
        ]
      : [
          `Final Score: ${stats.score}`,
          `Best Personal Score: ${stats.bestScore}`,
          `Distance Achieved: ${stats.distance} m`,
          `Highest Stage Reached: Stage ${stats.stage}`,
          `Total Collectibles: ${stats.collectibles}`,
          `Challenges Completed: ${stats.challengesCompleted || 0}`
        ];

    const body = scene.add
      .text(0, 16, lines.join('\n'), {
        fontFamily: 'Nunito',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#f1f5f9',
        lineSpacing: 7,
        align: 'center'
      })
      .setOrigin(0.5);

    const restartBtn = this.makeBtn(-125, 152, isStory ? '↻ RETRY CHAPTER' : '↻ PLAY AGAIN', 0x22c55e, () => {
      audioManager.playUI('click');
      onRestart();
    });
    const menuBtn = this.makeBtn(125, 152, '🏠 MAIN MENU', 0x3b82f6, () => {
      audioManager.playUI('back');
      onMainMenu();
    });

    this.container.add([card, title, quip, body, restartBtn, menuBtn]);
    if (react) this.container.add(react);
  }

  makeBtn(x, y, text, color, cb) {
    const g = this.scene.add.container(x, y);
    const bg = this.scene.add
      .rectangle(0, 0, 210, 50, color)
      .setStrokeStyle(2, 0xffffff, 0.45)
      .setInteractive({ useHandCursor: true });
    const label = this.scene.add
      .text(0, 0, text, {
        fontFamily: 'Nunito',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    bg.on('pointerover', () => bg.setScale(1.04));
    bg.on('pointerout', () => bg.setScale(1));
    bg.on('pointerdown', cb);
    g.add([bg, label]);
    return g;
  }
}
