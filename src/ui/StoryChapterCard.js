import audioManager from '../systems/AudioManager.js';

/**
 * Displays a Story Mode chapter card with illustration, completion badge,
 * lock status, and Play / Replay action button.
 */
export default class StoryChapterCard {
  constructor(scene, x, y, chapter, { unlocked, completed, onSelect }) {
    this.scene = scene;
    this.container = scene.add.container(x, y);

    const w = 278;
    const h = 360;
    const borderColor = completed ? 0x4ade80 : unlocked ? 0xa855f7 : 0x475569;

    const cardBg = scene.add
      .rectangle(0, 0, w, h, 0x120b2c, 0.94)
      .setStrokeStyle(3, borderColor);

    const thumb = scene.add.image(0, -96, chapter.bgKey).setDisplaySize(250, 128);
    const thumbFrame = scene.add
      .rectangle(0, -96, 252, 130)
      .setStrokeStyle(2, 0xffffff, 0.25);

    const badgeText = completed ? '✓ COMPLETED' : unlocked ? '★ UNLOCKED' : '🔒 LOCKED';
    const badgeColor = completed ? '#4ade80' : unlocked ? '#fde047' : '#94a3b8';

    const chapNum = scene.add
      .text(-122, -168, `CHAPTER ${chapter.id}`, {
        fontFamily: 'Fredoka',
        fontSize: '14px',
        color: '#38bdf8'
      })
      .setOrigin(0, 0.5);

    const badge = scene.add
      .text(122, -168, badgeText, {
        fontFamily: 'Nunito',
        fontSize: '12px',
        fontStyle: 'bold',
        color: badgeColor
      })
      .setOrigin(1, 0.5);

    const title = scene.add
      .text(0, -8, chapter.title, {
        fontFamily: 'Fredoka',
        fontSize: '20px',
        color: '#ffffff',
        align: 'center',
        wordWrap: { width: 248 }
      })
      .setOrigin(0.5);

    const desc = scene.add
      .text(0, 56, chapter.description, {
        fontFamily: 'Nunito',
        fontSize: '13px',
        color: '#cbd5e1',
        align: 'center',
        wordWrap: { width: 244 }
      })
      .setOrigin(0.5);

    const reward = scene.add
      .text(0, 108, `Boss: ${chapter.bossName}`, {
        fontFamily: 'Nunito',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#f9a8d4'
      })
      .setOrigin(0.5);

    const btnColor = unlocked ? (completed ? 0x2563eb : 0x22c55e) : 0x334155;
    const btnBg = scene.add
      .rectangle(0, 148, 210, 42, btnColor)
      .setStrokeStyle(2, 0xffffff, unlocked ? 0.45 : 0.15);
    const btnLabel = scene.add
      .text(0, 148, unlocked ? (completed ? 'REPLAY CHAPTER' : 'PLAY CHAPTER') : 'LOCKED', {
        fontFamily: 'Nunito',
        fontSize: '15px',
        fontStyle: 'bold',
        color: unlocked ? '#ffffff' : '#94a3b8'
      })
      .setOrigin(0.5);

    if (unlocked) {
      btnBg.setInteractive({ useHandCursor: true });
      btnBg.on('pointerover', () => btnBg.setScale(1.04));
      btnBg.on('pointerout', () => btnBg.setScale(1));
      btnBg.on('pointerdown', () => {
        audioManager.playUI('click');
        onSelect(chapter.id);
      });
    }

    this.container.add([
      cardBg,
      thumb,
      thumbFrame,
      chapNum,
      badge,
      title,
      desc,
      reward,
      btnBg,
      btnLabel
    ]);
  }
}
