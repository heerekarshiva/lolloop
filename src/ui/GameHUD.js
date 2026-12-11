import { EMOTIONS, EMOTION_ORDER, GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import audioManager from '../systems/AudioManager.js';

/**
 * Clean, readable Gameplay HUD displaying:
 * - Portrait, Health Hearts, Score / Stage / Distance / Collectibles / Difficulty
 * - Active Emotion indicator + clickable P1 Emotion Bar
 * - Ability cooldown meter
 * - Story Missions or Unlimited Optional Challenge
 * - Pause button & Touch controls for mobile/tablet
 */
export default class GameHUD {
  constructor(scene, { mode, characterConfig, emotionManager, movementController, onPause }) {
    this.scene = scene;
    this.mode = mode;
    this.characterConfig = characterConfig;
    this.emotionManager = emotionManager;
    this.movementController = movementController;
    this.onPause = onPause;

    this.container = scene.add.container(0, 0).setScrollFactor(0).setDepth(100);
    this.emotionButtons = {};
    this.hearts = [];
    this.build();
  }

  build() {
    const s = this.scene;

    // Top-left Player Card
    const topCard = s.add
      .rectangle(16, 14, 372, 82, 0x0b071d, 0.78)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0xffffff, 0.18);
    this.container.add(topCard);

    const portraitKey = `portrait_${this.characterConfig.id}`;
    if (s.textures.exists(portraitKey)) {
      const portrait = s.add.image(52, 55, portraitKey).setDisplaySize(54, 54);
      this.container.add(portrait);
    }

    const nameText = s.add.text(88, 22, this.characterConfig.name.toUpperCase(), {
      fontFamily: 'Fredoka',
      fontSize: '18px',
      color: this.characterConfig.accentHex
    });
    this.container.add(nameText);

    // Hearts
    for (let i = 0; i < 3; i++) {
      const h = s.add
        .text(88 + i * 24, 46, '❤', { fontSize: '18px', color: '#fb7185' });
      this.hearts.push(h);
      this.container.add(h);
    }

    // Score / Stage / Distance summary
    this.statsText = s.add.text(172, 24, '', {
      fontFamily: 'Nunito',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#f8fafc',
      lineSpacing: 3
    });
    this.container.add(this.statsText);

    // Top-center Mission / Challenge Box
    const centerH = this.mode === 'story' ? 88 : 68;
    const centerBox = s.add
      .rectangle(GAME_WIDTH / 2, 14, 420, centerH, 0x0b071d, 0.76)
      .setOrigin(0.5, 0)
      .setStrokeStyle(2, 0xa855f7, 0.35);
    this.objectiveTitle = s.add
      .text(GAME_WIDTH / 2, 22, modeTitle(this.mode), {
        fontFamily: 'Fredoka',
        fontSize: '14px',
        color: '#fde047'
      })
      .setOrigin(0.5, 0);
    this.objectiveBody = s.add
      .text(GAME_WIDTH / 2, 42, '', {
        fontFamily: 'Nunito',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e2e8f0',
        align: 'center'
      })
      .setOrigin(0.5, 0);
    this.container.add([centerBox, this.objectiveTitle, this.objectiveBody]);

    // Top-right Ability & Pause
    const rightCard = s.add
      .rectangle(GAME_WIDTH - 16, 14, 286, 74, 0x0b071d, 0.78)
      .setOrigin(1, 0)
      .setStrokeStyle(2, 0xffffff, 0.18);
    this.abilityLabel = s.add
      .text(GAME_WIDTH - 286, 22, `${this.characterConfig.abilityName}`, {
        fontFamily: 'Nunito',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#bae6fd'
      });
    const cdTrack = s.add
      .rectangle(GAME_WIDTH - 286, 52, 180, 14, 0x1e293b)
      .setOrigin(0, 0.5);
    this.cdFill = s.add
      .rectangle(GAME_WIDTH - 286, 52, 180, 14, 0x38bdf8)
      .setOrigin(0, 0.5);

    const pauseBtn = s.add
      .rectangle(GAME_WIDTH - 52, 50, 52, 44, 0x334155)
      .setStrokeStyle(2, 0xffffff, 0.35)
      .setInteractive({ useHandCursor: true });
    const pauseTxt = s.add
      .text(GAME_WIDTH - 52, 50, '⏸', { fontSize: '20px', color: '#ffffff' })
      .setOrigin(0.5);
    pauseBtn.on('pointerdown', () => {
      audioManager.playUI('click');
      if (this.onPause) this.onPause();
    });

    this.container.add([rightCard, this.abilityLabel, cdTrack, this.cdFill, pauseBtn, pauseTxt]);

    // Bottom-left P1 Emotion Bar (Clickable & Keyboard-Synced)
    const barBg = s.add
      .rectangle(16, GAME_HEIGHT - 14, 548, 58, 0x0b071d, 0.82)
      .setOrigin(0, 1)
      .setStrokeStyle(2, 0xffffff, 0.18);
    const p1Tag = s.add
      .text(28, GAME_HEIGHT - 51, 'P1 EMOTIONS', {
        fontFamily: 'Fredoka',
        fontSize: '12px',
        color: '#cbd5e1'
      });
    this.container.add([barBg, p1Tag]);

    EMOTION_ORDER.forEach((emoId, idx) => {
      const emo = EMOTIONS[emoId];
      const bx = 158 + idx * 80;
      const by = GAME_HEIGHT - 42;
      const pill = s.add
        .rectangle(bx, by, 74, 40, 0x1e293b, 0.92)
        .setStrokeStyle(2, emo.color, 0.55)
        .setInteractive({ useHandCursor: true });
      const label = s.add
        .text(bx, by, `${emo.icon} ${emo.label}\n[${emo.keyHint.split('/')[0].trim()}]`, {
          fontFamily: 'Nunito',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffffff',
          align: 'center'
        })
        .setOrigin(0.5);
      pill.on('pointerdown', () => {
        this.emotionManager.setEmotion(emoId);
      });
      this.emotionButtons[emoId] = { pill, label, emo };
      this.container.add([pill, label]);
    });

    // Bottom-right P2 Movement Controls & Touch Pad
    const p2Hint = s.add
      .text(
        GAME_WIDTH - 20,
        GAME_HEIGHT - 18,
        'P2: ◀ ▶ / AD Move  •  ▲ / Space Jump  •  Shift / E Ability',
        {
          fontFamily: 'Nunito',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#cbd5e1',
          backgroundColor: '#0b071dcc',
          padding: { x: 10, y: 6 }
        }
      )
      .setOrigin(1, 1);
    this.container.add(p2Hint);

    this.buildTouchControls();
    this.updateEmotionHighlight(this.emotionManager.getEmotion());
  }

  buildTouchControls() {
    // Compact on-screen P2 buttons for touch devices (only shown if touch is primary or mobile width)
    const isTouch = this.scene.sys.game.device.input.touch && window.innerWidth < 1024;
    if (!isTouch) return;

    const s = this.scene;
    const makePadBtn = (x, y, txt, action) => {
      const bg = s.add
        .circle(x, y, 28, 0x0f172a, 0.7)
        .setStrokeStyle(2, 0x38bdf8)
        .setInteractive();
      const label = s.add.text(x, y, txt, { fontSize: '20px', color: '#ffffff' }).setOrigin(0.5);
      bg.on('pointerdown', () => this.movementController.setTouchInput(action, true));
      bg.on('pointerup', () => this.movementController.setTouchInput(action, false));
      bg.on('pointerout', () => this.movementController.setTouchInput(action, false));
      this.container.add([bg, label]);
    };

    makePadBtn(GAME_WIDTH - 210, GAME_HEIGHT - 88, '◀', 'left');
    makePadBtn(GAME_WIDTH - 140, GAME_HEIGHT - 88, '▶', 'right');
    makePadBtn(GAME_WIDTH - 70, GAME_HEIGHT - 140, '▲', 'jump');
    makePadBtn(GAME_WIDTH - 70, GAME_HEIGHT - 74, '⚡', 'ability');
  }

  updateEmotionHighlight(activeId) {
    for (const [id, entry] of Object.entries(this.emotionButtons)) {
      const isSelected = id === activeId;
      entry.pill.setFillStyle(isSelected ? entry.emo.color : 0x1e293b, isSelected ? 0.95 : 0.9);
      entry.pill.setStrokeStyle(isSelected ? 3 : 2, entry.emo.color, isSelected ? 1 : 0.45);
      entry.label.setColor(isSelected ? '#09061a' : '#ffffff');
    }
  }

  updateHealth(hp) {
    this.hearts.forEach((h, idx) => {
      h.setText(idx < hp ? '❤' : '♡');
      h.setColor(idx < hp ? '#fb7185' : '#475569');
    });
  }

  updateAbility(progress) {
    this.cdFill.width = 180 * Math.min(1, Math.max(0, progress));
    this.cdFill.setFillStyle(progress >= 1 ? 0x4ade80 : 0x38bdf8);
    this.abilityLabel.setText(
      progress >= 1
        ? `${this.characterConfig.abilityName}: READY!`
        : `${this.characterConfig.abilityName}: Cooldown`
    );
  }

  updateStoryStats({ chapterTitle, crystals, missions }) {
    this.statsText.setText(`Crystals: ${crystals}\n${chapterTitle}`);
    const lines = missions.map(
      (m) => `${m.completed ? '✅' : '⬜'} ${m.label} (${m.current}/${m.target})`
    );
    this.objectiveBody.setText(lines.join('\n'));
  }

  updateUnlimitedStats({ score, bestScore, distance, stage, tierLabel, crystals, multiplier, challengeText }) {
    this.statsText.setText(
      `Score: ${score} (Best: ${bestScore})  x${multiplier}\nStage ${stage} (${tierLabel}) • ${distance}m • 💎${crystals}`
    );
    this.objectiveTitle.setText('OPTIONAL CO-OP CHALLENGE');
    this.objectiveBody.setText(challengeText);
  }
}

function modeTitle(mode) {
  return mode === 'story' ? 'STORY CHAPTER OBJECTIVES' : 'OPTIONAL CO-OP CHALLENGE';
}
