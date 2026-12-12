import Phaser from 'phaser';
import { CHARACTERS, EMOTIONS } from '../config/gameConfig.js';
import progressManager from '../systems/ProgressManager.js';
import audioManager from '../systems/AudioManager.js';

/**
 * Shared BaseCharacter built as a Physics-enabled Phaser Container with a
 * multi-part animated rig that responds smoothly to movement and all 5 emotions
 * without interrupting jump or movement physics.
 */
export default class BaseCharacter extends Phaser.GameObjects.Container {
  constructor(scene, x, y, characterId, sceneToken) {
    super(scene, x, y);
    this.id = characterId;
    this.config = CHARACTERS[characterId];
    this.stats = { ...this.config.stats };
    this.sceneToken = sceneToken;

    this.emotion = 'happy';
    this.facing = 1;
    this.isDead = false;
    this.isDashing = false;
    this.isGroundSmashing = false;
    this.invulnerableUntil = 0;
    this.speedMultiplier = 1;
    this.prevVelocityY = 0;
    this.animClock = 0;
    this.health = 3;
    this.maxHealth = 3;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.body.setSize(44, 56);
    this.body.setOffset(-22, -28);
    this.body.setGravityY(this.stats.gravityY);
    this.body.setBounce(this.stats.bounce);
    this.body.setMaxVelocity(760, 1050);

    // Visual container decoupled from physics hitbox for squash/stretch & facing
    this.visual = scene.add.container(0, 0);
    this.add(this.visual);

    this.auraRing = scene.add.ellipse(0, 4, 72, 72, EMOTIONS.happy.color, 0.16);
    this.visual.add(this.auraRing);

    this.parts = {};
    this.buildCharacterRig();
    this.buildEmotionOverlay();
    this.setEmotion('happy');
  }

  // Overridden by Bloby, Grumbo, Zippy
  buildCharacterRig() {}

  buildEmotionOverlay() {
    const s = this.scene;
    // Left & right eyebrows
    this.parts.browL = s.add.rectangle(-10, -16, 12, 3.5, 0x1e1b4b).setOrigin(0.5);
    this.parts.browR = s.add.rectangle(10, -16, 12, 3.5, 0x1e1b4b).setOrigin(0.5);

    // Eyes (sclera + pupils + excited stars)
    this.parts.eyeL = s.add.circle(-9, -6, 7.5, 0xffffff).setStrokeStyle(1.5, 0x0f172a);
    this.parts.eyeR = s.add.circle(9, -6, 7.5, 0xffffff).setStrokeStyle(1.5, 0x0f172a);
    this.parts.pupilL = s.add.circle(-8, -6, 4.2, 0x0f172a);
    this.parts.pupilR = s.add.circle(10, -6, 4.2, 0x0f172a);
    this.parts.shineL = s.add.circle(-10, -8, 1.8, 0xffffff);
    this.parts.shineR = s.add.circle(8, -8, 1.8, 0xffffff);

    // Mouth graphics updated per emotion
    this.parts.mouth = s.add.graphics();

    // Emotion extras (tears, anger steam, sweat drop, star sparkles)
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

  setFacing(dir) {
    if (dir === 0 || this.facing === dir) return;
    this.facing = dir > 0 ? 1 : -1;
    this.visual.scaleX = this.facing * Math.abs(this.visual.scaleX);
  }

  setEmotion(emotionId) {
    if (!EMOTIONS[emotionId]) return;
    this.emotion = emotionId;
    const cfg = EMOTIONS[emotionId];

    this.auraRing.setFillStyle(cfg.color, 0.22);

    // Speed bonus when excited, cautious steadiness when scared
    this.speedMultiplier = emotionId === 'excited' ? 1.12 : emotionId === 'sad' ? 0.94 : 1.0;

    this.updateFaceForEmotion(emotionId);
    this.spawnEmotionBurst(cfg.color);
  }

  updateFaceForEmotion(emotionId) {
    const { browL, browR, eyeL, eyeR, pupilL, pupilR, mouth, fxGroup } = this.parts;
    fxGroup.removeAll(true);
    mouth.clear();

    browL.setRotation(0);
    browR.setRotation(0);
    eyeL.setScale(1);
    eyeR.setScale(1);
    pupilL.setScale(1);
    pupilR.setScale(1);
    pupilL.setFillStyle(0x0f172a);
    pupilR.setFillStyle(0x0f172a);

    if (emotionId === 'happy') {
      browL.setPosition(-10, -16).setRotation(-0.15);
      browR.setPosition(10, -16).setRotation(0.15);
      mouth.fillStyle(0x7f1d1d, 1);
      mouth.fillCircle(0, 6, 7);
      mouth.fillStyle(0xfb7185, 1);
      mouth.fillEllipse(0, 9, 8, 5);
    } else if (emotionId === 'angry') {
      browL.setPosition(-9, -14).setRotation(0.42);
      browR.setPosition(9, -14).setRotation(-0.42);
      pupilL.setFillStyle(0xdc2626);
      pupilR.setFillStyle(0xdc2626);
      mouth.lineStyle(3, 0x1e1b4b, 1);
      mouth.beginPath();
      mouth.moveTo(-8, 10);
      mouth.lineTo(-3, 6);
      mouth.lineTo(3, 10);
      mouth.lineTo(8, 6);
      mouth.strokePath();

      const puffL = this.scene.add.circle(-20, -24, 5, 0xfca5a5, 0.85);
      const puffR = this.scene.add.circle(20, -24, 5, 0xfca5a5, 0.85);
      fxGroup.add([puffL, puffR]);
    } else if (emotionId === 'scared') {
      browL.setPosition(-10, -18).setRotation(-0.35);
      browR.setPosition(10, -18).setRotation(0.35);
      eyeL.setScale(1.18);
      eyeR.setScale(1.18);
      pupilL.setScale(0.65);
      pupilR.setScale(0.65);
      mouth.fillStyle(0x0f172a, 1);
      mouth.fillEllipse(0, 9, 9, 11);

      const sweat = this.scene.add.ellipse(20, -12, 5, 8, 0x38bdf8, 0.9);
      fxGroup.add(sweat);
    } else if (emotionId === 'sad') {
      browL.setPosition(-10, -15).setRotation(-0.32);
      browR.setPosition(10, -15).setRotation(0.32);
      mouth.lineStyle(2.5, 0x1e1b4b, 1);
      mouth.beginPath();
      mouth.arc(0, 12, 7, Math.PI * 1.15, Math.PI * 1.85);
      mouth.strokePath();

      const tearL = this.scene.add.ellipse(-12, 4, 4, 10, 0x60a5fa, 0.85);
      const tearR = this.scene.add.ellipse(12, 4, 4, 10, 0x60a5fa, 0.85);
      fxGroup.add([tearL, tearR]);
    } else if (emotionId === 'excited') {
      browL.setPosition(-10, -19).setRotation(-0.2);
      browR.setPosition(10, -19).setRotation(0.2);
      pupilL.setFillStyle(0xf59e0b).setScale(1.15);
      pupilR.setFillStyle(0xf59e0b).setScale(1.15);
      mouth.fillStyle(0x7f1d1d, 1);
      mouth.fillEllipse(0, 7, 13, 10);

      const star1 = this.scene.add.star(-22, -16, 4, 2, 6, 0xfde047);
      const star2 = this.scene.add.star(22, -14, 4, 2, 6, 0x38bdf8);
      fxGroup.add([star1, star2]);
    }
  }

  spawnEmotionBurst(color) {
    if (!this.scene || !this.scene.add) return;
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI * 2 * i) / 6;
      const p = this.scene.add.circle(this.x, this.y, 4.5, color, 0.9).setDepth(30);
      this.scene.tweens.add({
        targets: p,
        x: this.x + Math.cos(angle) * 42,
        y: this.y + Math.sin(angle) * 42,
        alpha: 0,
        scale: 0.2,
        duration: 340,
        onComplete: () => p.destroy()
      });
    }
  }

  onJump(isAirJump = false) {
    audioManager.playJump(this.id, this.sceneToken);
    this.playSquash(0.82, 1.24, 160);
    this.spawnDust(isAirJump ? EMOTIONS[this.emotion].color : 0xffffff, 5);
  }

  onLand(impactSpeed = 200) {
    audioManager.playLand(this.id, impactSpeed, this.sceneToken);
    const squashAmount = Math.min(0.32, impactSpeed / 1800);
    this.playSquash(1 + squashAmount, 1 - squashAmount * 0.8, 150);
    if (impactSpeed > 260) {
      this.spawnDust(0xe2e8f0, 6);
    }
  }

  playSquash(sx, sy, duration = 150) {
    if (!this.scene || !this.visual) return;
    this.scene.tweens.killTweensOf(this.visual);
    this.visual.setScale(this.facing * sx, sy);
    this.scene.tweens.add({
      targets: this.visual,
      scaleX: this.facing,
      scaleY: 1,
      duration,
      ease: 'Back.easeOut'
    });
  }

  spawnDust(color = 0xffffff, count = 5) {
    if (!this.scene || !this.scene.add) return;
    for (let i = 0; i < count; i++) {
      const p = this.scene.add
        .circle(this.x + (Math.random() - 0.5) * 26, this.y + 24, 3 + Math.random() * 3, color, 0.75)
        .setDepth(20);
      this.scene.tweens.add({
        targets: p,
        x: p.x + (Math.random() - 0.5) * 40,
        y: p.y - 10 - Math.random() * 18,
        alpha: 0,
        scale: 0.2,
        duration: 280,
        onComplete: () => p.destroy()
      });
    }
  }

  takeDamage(knockbackX = 0) {
    const now = this.scene.time.now;
    if (now < this.invulnerableUntil || this.isDead) return false;
    this.invulnerableUntil = now + 1300;
    this.health = Math.max(0, this.health - 1);
    audioManager.playHurt(this.id, this.sceneToken);

    this.body.setVelocity(knockbackX, -340);
    this.scene.tweens.add({
      targets: this.visual,
      alpha: 0.35,
      duration: 90,
      yoyo: true,
      repeat: 5,
      onComplete: () => {
        if (this.visual) this.visual.setAlpha(1);
      }
    });
    this.scene.events.emit('player:damaged', this.health, this.maxHealth);
    return true;
  }

  heal(amount = 1) {
    this.health = Math.min(this.maxHealth, this.health + amount);
    this.scene.events.emit('player:healed', this.health, this.maxHealth);
  }

  triggerSpecialAbility() {
    return { type: 'none' };
  }

  update(delta) {
    if (this.isDead || !this.body) return;
    this.animClock += delta * 0.008;

    const grounded = this.body.blocked.down || this.body.touching.down;
    const speedX = Math.abs(this.body.velocity.x);

    if (grounded && speedX > 35) {
      audioManager.playFootstep(this.id, this.sceneToken);
      const bob = Math.sin(this.animClock * 2.2) * 3;
      this.visual.y = bob;
      if (this.parts.footL && this.parts.footR) {
        this.parts.footL.y = 22 + Math.sin(this.animClock * 2.2) * 4;
        this.parts.footR.y = 22 - Math.sin(this.animClock * 2.2) * 4;
      }
    } else {
      this.visual.y = Math.sin(this.animClock * 0.6) * 1.5;
      if (this.parts.footL && this.parts.footR) {
        this.parts.footL.y = 22;
        this.parts.footR.y = 22;
      }
    }

    // crouch squash (visual only; hitbox unchanged so collisions stay stable)
    const targetSY = this.isCrouching ? 0.72 : 1;
    const targetSX = this.isCrouching ? 1.14 : 1;
    this.visual.scaleY += (targetSY - this.visual.scaleY) * 0.3;
    this.visual.scaleX += (targetSX - this.visual.scaleX) * 0.3;
    if (this.isCrouching) this.visual.y += 8;

    // Subtle emotion aura pulse + trailing movement sparkle FX
    const pulse = 1 + Math.sin(this.animClock * 0.8) * 0.08;
    this.auraRing.setScale(pulse);

    const q = progressManager.getSettings().quality;
    const trailChance = q === 'low' ? 0 : q === 'high' ? 0.28 : 0.12;
    if ((speedX > 130 || Math.abs(this.body.velocity.y) > 180) && Math.random() < trailChance) {
      const color = EMOTIONS[this.emotion]?.color || 0xffffff;
      const trail = this.scene.add
        .circle(this.x + (Math.random() - 0.5) * 14, this.y + (Math.random() - 0.5) * 14, 3.5, color, 0.75)
        .setDepth(19);
      this.scene.tweens.add({
        targets: trail,
        alpha: 0,
        scale: 0.2,
        duration: 240,
        onComplete: () => trail.destroy()
      });
    }
  }
}
