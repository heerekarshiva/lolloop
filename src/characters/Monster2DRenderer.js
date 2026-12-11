import Phaser from 'phaser';
import { CHARACTERS_2D, EMOTIONS_2D, SKINS_2D } from '../config/worldCatalog.js';

/**
 * 2D Cartoon Monster Renderer for Bloby, Grumbo & Zippy with smooth outlines,
 * skins/costumes, expressive eyes/mouths/brows for all 5 emotions, and smooth squash/stretch.
 */
export default class Monster2DRenderer {
  constructor(scene, x, y, characterId = 'bloby', skinId = 'default') {
    this.scene = scene;
    this.characterId = CHARACTERS_2D[characterId] ? characterId : 'bloby';
    this.skinId = skinId;
    this.emotion = 'happy';
    this.facing = 1;
    this.animClock = 0;

    this.container = scene.add.container(x, y).setDepth(30);
    this.visual = scene.add.container(0, 0);
    this.container.add(this.visual);

    // Emotion energy aura
    this.aura = scene.add.ellipse(0, 4, 78, 78, EMOTIONS_2D.happy.colorInt, 0.22);
    this.visual.add(this.aura);

    this.parts = {};
    this.buildCharacter();
    this.buildFace();
    this.buildSkinCostume(skinId);
    this.setEmotion('happy');
  }

  buildCharacter() {
    const s = this.scene;
    const cfg = CHARACTERS_2D[this.characterId];
    const skin = SKINS_2D.find((sk) => sk.id === this.skinId) || SKINS_2D[0];
    const bodyColor = this.skinId === 'cosmic' ? 0x06b6d4 : this.skinId === 'flame' ? 0xea580c : cfg.colorInt;

    if (this.characterId === 'bloby') {
      const hornL = s.add.triangle(-15, -26, 0, 12, 7, -1, 13, 12, 0xf97316).setStrokeStyle(2, 0x3b0764);
      const hornR = s.add.triangle(15, -26, 0, 12, 6, -1, 13, 12, 0xf97316).setStrokeStyle(2, 0x3b0764);
      this.parts.armL = s.add.ellipse(-26, 2, 13, 10, bodyColor).setStrokeStyle(2.5, 0x2e1065);
      this.parts.armR = s.add.ellipse(26, 2, 13, 10, bodyColor).setStrokeStyle(2.5, 0x2e1065);
      this.parts.footL = s.add.ellipse(-11, 24, 13, 9, 0x5b21b6).setStrokeStyle(2, 0x2e1065);
      this.parts.footR = s.add.ellipse(11, 24, 13, 9, 0x5b21b6).setStrokeStyle(2, 0x2e1065);
      const body = s.add.circle(0, 0, 25, bodyColor).setStrokeStyle(3.5, 0x2e1065);
      const shine = s.add.ellipse(-9, -14, 13, 6, 0xf3e8ff, 0.65).setRotation(-0.35);
      this.visual.add([hornL, hornR, this.parts.footL, this.parts.footR, this.parts.armL, this.parts.armR, body, shine]);
    } else if (this.characterId === 'grumbo') {
      const hornL = s.add.triangle(-18, -28, 0, 15, 7, -2, 14, 15, 0xfef3c7).setStrokeStyle(2, 0x450a0a);
      const hornR = s.add.triangle(18, -28, 0, 15, 7, -2, 14, 15, 0xfef3c7).setStrokeStyle(2, 0x450a0a);
      this.parts.armL = s.add.circle(-29, 4, 12, bodyColor).setStrokeStyle(3, 0x450a0a);
      this.parts.armR = s.add.circle(29, 4, 12, bodyColor).setStrokeStyle(3, 0x450a0a);
      this.parts.footL = s.add.ellipse(-12, 24, 14, 9, 0x991b1b).setStrokeStyle(2, 0x450a0a);
      this.parts.footR = s.add.ellipse(12, 24, 14, 9, 0x991b1b).setStrokeStyle(2, 0x450a0a);
      const torso = s.add.ellipse(0, 0, 56, 52, bodyColor).setStrokeStyle(3.5, 0x450a0a);
      const belly = s.add.ellipse(0, 11, 34, 24, 0xfed7aa, 0.92);
      this.visual.add([hornL, hornR, this.parts.footL, this.parts.footR, torso, belly, this.parts.armL, this.parts.armR]);
    } else {
      const bigHorn = s.add.triangle(-8, -32, 0, 18, 8, -4, 15, 18, 0xfacc15).setStrokeStyle(2, 0x0c4a6e);
      const smallHorn = s.add.triangle(12, -27, 0, 10, 5, 0, 10, 10, 0xfacc15).setStrokeStyle(2, 0x0c4a6e);
      this.parts.armL = s.add.ellipse(-23, 3, 15, 7, bodyColor).setStrokeStyle(2.5, 0x0c4a6e);
      this.parts.armR = s.add.ellipse(23, 3, 15, 7, bodyColor).setStrokeStyle(2.5, 0x0c4a6e);
      this.parts.footL = s.add.ellipse(-9, 26, 14, 9, 0x1d4ed8).setStrokeStyle(2, 0xffffff);
      this.parts.footR = s.add.ellipse(9, 26, 14, 9, 0x1d4ed8).setStrokeStyle(2, 0xffffff);
      const oval = s.add.ellipse(0, 0, 40, 54, bodyColor).setStrokeStyle(3.5, 0x0c4a6e);
      const bolt = s.add.polygon(0, 14, [0, -6, 6, -6, 2, 1, 7, 1, -2, 10, 0, 2, -4, 2], skin.tint === 0xffffff ? 0xfde047 : skin.tint);
      this.visual.add([bigHorn, smallHorn, this.parts.footL, this.parts.footR, this.parts.armL, this.parts.armR, oval, bolt]);
    }
  }

  buildFace() {
    const s = this.scene;
    this.parts.eyeL = s.add.circle(-9, -7, 8, 0xffffff).setStrokeStyle(2, 0x0f172a);
    this.parts.eyeR = s.add.circle(9, -7, 8, 0xffffff).setStrokeStyle(2, 0x0f172a);
    this.parts.pupilL = s.add.circle(-8, -7, 4.3, 0x0f172a);
    this.parts.pupilR = s.add.circle(10, -7, 4.3, 0x0f172a);
    this.parts.shineL = s.add.circle(-10, -9, 2, 0xffffff);
    this.parts.shineR = s.add.circle(8, -9, 2, 0xffffff);
    this.parts.browL = s.add.rectangle(-10, -17, 13, 3.8, 0x0f172a);
    this.parts.browR = s.add.rectangle(10, -17, 13, 3.8, 0x0f172a);
    this.parts.mouth = s.add.graphics();
    this.parts.fxGroup = s.add.container(0, 0);

    this.visual.add([
      this.parts.eyeL,
      this.parts.eyeR,
      this.parts.pupilL,
      this.parts.pupilR,
      this.parts.shineL,
      this.parts.shineR,
      this.parts.browL,
      this.parts.browR,
      this.parts.mouth,
      this.parts.fxGroup
    ]);
  }

  buildSkinCostume(skinId) {
    if (skinId === 'royal') {
      const crown = this.scene.add
        .polygon(0, -34, [-12, 8, -10, -4, -4, 2, 0, -8, 4, 2, 10, -4, 12, 8], 0xfacc15)
        .setStrokeStyle(2, 0x713f12);
      this.visual.add(crown);
    } else if (skinId === 'cosmic') {
      const halo = this.scene.add.ellipse(0, -35, 34, 8).setStrokeStyle(2.5, 0x67e8f9);
      this.visual.add(halo);
    } else if (skinId === 'flame') {
      const crest = this.scene.add.triangle(0, -34, -8, 8, 0, -8, 8, 8, 0xfde047);
      this.visual.add(crest);
    }
  }

  setEmotion(emotionId) {
    if (!EMOTIONS_2D[emotionId]) return;
    this.emotion = emotionId;
    const cfg = EMOTIONS_2D[emotionId];
    this.aura.setFillStyle(cfg.colorInt, 0.25);

    const { browL, browR, eyeL, eyeR, pupilL, pupilR, mouth, fxGroup } = this.parts;
    fxGroup.removeAll(true);
    mouth.clear();

    browL.setRotation(0);
    browR.setRotation(0);
    eyeL.setScale(1);
    eyeR.setScale(1);
    pupilL.setScale(1).setFillStyle(0x0f172a);
    pupilR.setScale(1).setFillStyle(0x0f172a);

    if (emotionId === 'angry') {
      browL.setPosition(-9, -15).setRotation(0.45);
      browR.setPosition(9, -15).setRotation(-0.45);
      pupilL.setFillStyle(0xdc2626);
      pupilR.setFillStyle(0xdc2626);
      mouth.lineStyle(3, 0x0f172a, 1);
      mouth.strokeRoundedRect(-9, 5, 18, 8, 3);
      fxGroup.add([
        this.scene.add.circle(-22, -24, 5, 0xfca5a5, 0.9),
        this.scene.add.circle(22, -24, 5, 0xfca5a5, 0.9)
      ]);
    } else if (emotionId === 'happy') {
      browL.setPosition(-10, -18).setRotation(-0.15);
      browR.setPosition(10, -18).setRotation(0.15);
      mouth.fillStyle(0x7f1d1d, 1);
      mouth.fillCircle(0, 6, 8);
      mouth.fillStyle(0xfb7185, 1);
      mouth.fillEllipse(0, 10, 9, 5);
    } else if (emotionId === 'scared') {
      browL.setPosition(-10, -20).setRotation(-0.35);
      browR.setPosition(10, -20).setRotation(0.35);
      eyeL.setScale(1.2);
      eyeR.setScale(1.2);
      pupilL.setScale(0.6);
      pupilR.setScale(0.6);
      mouth.fillStyle(0x0f172a, 1);
      mouth.fillEllipse(0, 9, 9, 12);
      fxGroup.add(this.scene.add.ellipse(21, -14, 5, 9, 0x60a5fa, 0.9));
    } else if (emotionId === 'sad') {
      browL.setPosition(-10, -16).setRotation(-0.32);
      browR.setPosition(10, -16).setRotation(0.32);
      mouth.lineStyle(2.5, 0x0f172a, 1);
      mouth.beginPath();
      mouth.arc(0, 13, 7, Math.PI * 1.15, Math.PI * 1.85);
      mouth.strokePath();
      fxGroup.add([
        this.scene.add.ellipse(-12, 4, 4, 11, 0x60a5fa, 0.9),
        this.scene.add.ellipse(12, 4, 4, 11, 0x60a5fa, 0.9)
      ]);
    } else if (emotionId === 'excited') {
      browL.setPosition(-10, -20).setRotation(-0.2);
      browR.setPosition(10, -20).setRotation(0.2);
      pupilL.setFillStyle(0xf97316).setScale(1.15);
      pupilR.setFillStyle(0xf97316).setScale(1.15);
      mouth.fillStyle(0x7f1d1d, 1);
      mouth.fillEllipse(0, 7, 14, 10);
      fxGroup.add([
        this.scene.add.star(-23, -18, 4, 2, 6, 0xfde047),
        this.scene.add.star(23, -15, 4, 2, 6, 0x38bdf8)
      ]);
    }
  }

  syncState(monsterState, dt) {
    this.animClock += dt * 0.01;
    if (monsterState.emotion !== this.emotion) {
      this.setEmotion(monsterState.emotion);
    }

    // Smooth interpolation toward authoritative position
    this.container.x = Phaser.Math.Linear(this.container.x, monsterState.x, Math.min(1, dt * 0.022));
    this.container.y = Phaser.Math.Linear(this.container.y, monsterState.y, Math.min(1, dt * 0.022));

    this.facing = monsterState.facing >= 0 ? 1 : -1;
    const emoCfg = EMOTIONS_2D[monsterState.emotion] || EMOTIONS_2D.happy;
    const targetScaleY = emoCfg.sizeScale * (monsterState.crouching ? 0.65 : 1);
    const targetScaleX = emoCfg.sizeScale * (monsterState.crouching ? 1.15 : 1) * this.facing;

    this.visual.scaleX += (targetScaleX - this.visual.scaleX) * Math.min(1, dt * 0.018);
    this.visual.scaleY += (targetScaleY - this.visual.scaleY) * Math.min(1, dt * 0.018);

    // Run / Jump / Scared shake animation
    if (monsterState.anim === 'run') {
      this.visual.y = Math.sin(this.animClock * 2.4) * 3;
      if (this.parts.footL && this.parts.footR) {
        this.parts.footL.y = 24 + Math.sin(this.animClock * 2.4) * 4;
        this.parts.footR.y = 24 - Math.sin(this.animClock * 2.4) * 4;
      }
    } else {
      this.visual.y = Math.sin(this.animClock * 0.7) * 1.5;
    }

    this.visual.x = monsterState.emotion === 'scared' ? Math.sin(this.animClock * 6) * 2 : 0;
    this.aura.setScale(1 + Math.sin(this.animClock) * 0.08);
  }

  destroy() {
    this.container.destroy();
  }
}
