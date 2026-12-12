import { EMOTIONS, EMOTION_ORDER, GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import audioManager from '../systems/AudioManager.js';
import progressManager from '../systems/ProgressManager.js';

/**
 * Clean, readable Gameplay HUD displaying:
 * - Portrait, Health Hearts, Score / Stage / Distance / Collectibles / Difficulty
 * - Active Emotion indicator + clickable P1 Emotion Bar
 * - Ability cooldown meter
 * - Story Missions or Unlimited Optional Challenge
 * - Pause button & Touch controls for mobile/tablet
 */
export default class GameHUD {
  constructor(scene, { mode, characterConfig, emotionManager, movementController, onPause, role = null }) {
    this.scene = scene;
    this.mode = mode;
    this.characterConfig = characterConfig;
    this.emotionManager = emotionManager;
    this.movementController = movementController;
    this.onPause = onPause;
    this.role = role; // null = local co-op, 'p1' | 'p2' = online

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
      .text(28, GAME_HEIGHT - 51, this.role === 'p2' ? 'P1 CHOOSES EMOTIONS' : 'P1 EMOTIONS', {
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
        if (this.role === 'p2') return; // Body Master can't change emotions online
        this.emotionManager.setEmotion(emoId);
      });
      if (this.role === 'p2') {
        pill.setAlpha(0.45);
        label.setAlpha(0.6);
      }
      this.emotionButtons[emoId] = { pill, label, emo };
      this.container.add([pill, label]);
    });

    // Bottom-right P2 Movement Controls & Touch Pad
    const p2Hint = this.p2Hint = s.add
      .text(
        GAME_WIDTH - 20,
        GAME_HEIGHT - 18,
        this.role === 'p1'
          ? 'You are P1 — Emotion Master (your partner moves the body)'
          : 'P2: ◀ ▶ / AD Move  •  ▲ / Space Jump  •  Shift / E Ability',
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
    // Large multi-touch pad. Shown on every touch-capable device (phones AND tablets).
    const isTouch = this.scene.sys.game.device.input.touch;
    if (!isTouch) return;
    if (this.role === 'p1') return; // online Emotion Master has no body controls

    const s = this.scene;
    const scale = progressManager.getSettings().buttonScale || 1;
    const R = 40 * scale;
    // hide the keyboard hint on touch screens; it only wastes space
    this.p2Hint?.setVisible(false);

    const makePadBtn = (x, y, txt, action, radius = R, color = 0x38bdf8) => {
      const bg = s.add
        .circle(x, y, radius, 0x0f172a, 0.62)
        .setStrokeStyle(3, color, 0.9)
        .setInteractive();
      const label = s.add.text(x, y, txt, { fontSize: `${Math.round(radius * 0.8)}px`, color: '#ffffff' }).setOrigin(0.5);
      const press = (e) => {
        this.movementController.setTouchInput(action, true);
        bg.setFillStyle(color, 0.45);
        if (e && e.event && e.event.cancelable) e.event.preventDefault?.();
      };
      const release = () => {
        this.movementController.setTouchInput(action, false);
        bg.setFillStyle(0x0f172a, 0.62);
      };
      bg.on('pointerdown', press);
      bg.on('pointerup', release);
      bg.on('pointerout', release);
      bg.on('pointerupoutside', release);
      this.container.add([bg, label]);
    };

    const Y = GAME_HEIGHT - 150;
    makePadBtn(100, Y, '◀', 'left');
    makePadBtn(100 + R * 2.5, Y, '▶', 'right');
    makePadBtn(GAME_WIDTH - 100, Y, '▲', 'jump', R * 1.15, 0x4ade80);
    makePadBtn(GAME_WIDTH - 100 - R * 2.6, Y + 18, '⚡', 'ability', R * 0.9, 0xfde047);
    makePadBtn(GAME_WIDTH - 100 - R * 4.6, Y + 28, '⤓', 'crouch', R * 0.75, 0xf472b6);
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
