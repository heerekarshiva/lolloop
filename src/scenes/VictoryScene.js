import Phaser from 'phaser';
import { CHARACTERS, GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import audioManager from '../systems/AudioManager.js';
import storyManager from '../systems/StoryManager.js';
import webFX from '../systems/WebFXManager.js';

export default class VictoryScene extends Phaser.Scene {
  constructor() {
    super({ key: 'VictoryScene' });
  }

  init(data) {
    this.characterId = data?.characterId || 'bloby';
  }

  create() {
    this.sceneToken = `victory_${Date.now()}`;
    audioManager.setSceneToken(this.sceneToken);
    audioManager.stopBossAudio();
    audioManager.stopAmbience();
    audioManager.playMusic('victory', this.sceneToken);
    webFX.setEmotionAura('happy');
    webFX.triggerFlash('rgba(250, 204, 21, 0.35)');

    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_victory_celebration');
    bg.setScale(Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height));
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x070416, 0.44);

    // Emotion Core reunion visual
    const coreGlow = this.add.circle(GAME_WIDTH / 2, 165, 58, 0xfde047, 0.35);
    const coreStar = this.add.star(GAME_WIDTH / 2, 165, 6, 22, 42, 0xfacc15).setStrokeStyle(3, 0xffffff);
    this.tweens.add({
      targets: [coreGlow, coreStar],
      scale: 1.15,
      angle: 180,
      duration: 2400,
      yoyo: true,
      repeat: -1
    });

    this.add
      .text(GAME_WIDTH / 2, 64, 'EMOTIONIA RESTORED!', {
        fontFamily: 'Fredoka',
        fontSize: '52px',
        color: '#fde047',
        stroke: '#3b0764',
        strokeThickness: 9
      })
      .setOrigin(0.5);

    // Celebratory dancing trio
    ['bloby', 'grumbo', 'zippy'].forEach((id, idx) => {
      const x = GAME_WIDTH / 2 + (idx - 1) * 230;
      const img = this.add.image(x, 305, `portrait_${id}`).setDisplaySize(145, 145);
      this.tweens.add({
        targets: img,
        y: 280,
        duration: 520,
        delay: idx * 140,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    });

    // Ending dialogue card
    const dialogues = storyManager.getEndingDialogue(this.characterId);
    const card = this.add
      .rectangle(GAME_WIDTH / 2, 485, 860, 145, 0x0f0a2a, 0.9)
      .setStrokeStyle(3, 0xa855f7);
    this.speakerTxt = this.add
      .text(GAME_WIDTH / 2, 434, dialogues[0].speaker, {
        fontFamily: 'Fredoka',
        fontSize: '21px',
        color: '#fde047'
      })
      .setOrigin(0.5);
    this.lineTxt = this.add
      .text(GAME_WIDTH / 2, 488, dialogues[0].text, {
        fontFamily: 'Nunito',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
        wordWrap: { width: 800 }
      })
      .setOrigin(0.5);

    let step = 0;
    const nextDialogueBtn = this.add
      .rectangle(GAME_WIDTH / 2, 616, 260, 48, 0x22c55e)
      .setStrokeStyle(2, 0xffffff, 0.45)
      .setInteractive({ useHandCursor: true });
    const nextLbl = this.add
      .text(GAME_WIDTH / 2, 616, 'NEXT SCENE →', {
        fontFamily: 'Fredoka',
        fontSize: '19px',
        color: '#ffffff'
      })
      .setOrigin(0.5);

    nextDialogueBtn.on('pointerdown', () => {
      audioManager.playUI('click');
      step += 1;
      if (step < dialogues.length) {
        this.speakerTxt.setText(dialogues[step].speaker);
        this.lineTxt.setText(dialogues[step].text);
      } else if (step === dialogues.length) {
        // Post-credits teaser!
        const post = storyManager.getPostCreditsDialogue();
        this.speakerTxt.setText(`POST-CREDITS: ${post.speaker}`);
        this.lineTxt.setText(post.text);
        nextLbl.setText('♾ TRY UNLIMITED MODE');
        nextDialogueBtn.setFillStyle(0x0284c7);
      } else {
        this.scene.start('UnlimitedModeScene', { view: 'menu' });
      }
    });

    const menuBtn = this.add
      .rectangle(GAME_WIDTH / 2 + 250, 616, 180, 48, 0x334155)
      .setStrokeStyle(2, 0xffffff, 0.4)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(GAME_WIDTH / 2 + 250, 616, '🏠 MAIN MENU', {
        fontFamily: 'Nunito',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);
    menuBtn.on('pointerdown', () => {
      audioManager.playUI('back');
      this.scene.start('MainMenuScene');
    });

    // Credits footer
    this.add
      .text(
        GAME_WIDTH / 2,
        680,
        `Story Complete with ${CHARACTERS[this.characterId].name}!  •  Credits: Bloby, Grumbo & Zippy in Emotionia`,
        {
          fontFamily: 'Nunito',
          fontSize: '14px',
          color: '#cbd5e1'
        }
      )
      .setOrigin(0.5);
  }
}
