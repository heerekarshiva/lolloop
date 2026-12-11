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
      .text(0, -172, isStory ? `CHAPTER ${stats.chapterId || 1} FAILED` : stats.isNewHigh ? 'NEW HIGH SCORE!' : 'ADVENTURE ENDED', {
        fontFamily: 'Fredoka',
        fontSize: '36px',
        color: !isStory && stats.isNewHigh ? '#fde047' : '#ff4d6d'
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
      .text(0, -24, lines.join('\n'), {
        fontFamily: 'Nunito',
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#f1f5f9',
        lineSpacing: 10,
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

    this.container.add([card, title, body, restartBtn, menuBtn]);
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
