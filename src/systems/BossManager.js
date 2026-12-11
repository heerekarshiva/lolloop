import Phaser from 'phaser';
import { EMOTIONS, EMOTION_ORDER } from '../config/gameConfig.js';
import audioManager from './AudioManager.js';
import webFX from './WebFXManager.js';

const BOSS_PROFILES = {
  cloud_cracker: {
    name: 'Cloud Cracker',
    maxHp: 5,
    bodyColor: 0x60a5fa,
    accentColor: 0xfef08a,
    attackInterval: 2600,
    emotions: ['happy', 'excited', 'angry']
  },
  sugar_scrambler: {
    name: 'Sugar Scrambler',
    maxHp: 6,
    bodyColor: 0xf472b6,
    accentColor: 0xfde047,
    attackInterval: 2300,
    emotions: ['happy', 'scared', 'excited']
  },
  ember_golem: {
    name: 'Ember Golem',
    maxHp: 7,
    bodyColor: 0xdc2626,
    accentColor: 0xfb923c,
    attackInterval: 2100,
    emotions: ['sad', 'angry', 'excited']
  },
  glitch_keeper: {
    name: 'Glitch Keeper',
    maxHp: 8,
    bodyColor: 0x7c3aed,
    accentColor: 0x2dd4bf,
    attackInterval: 1900,
    emotions: ['scared', 'happy', 'angry', 'sad', 'excited']
  },
  mini_phantom: {
    name: 'Rift Guardian',
    maxHp: 4,
    bodyColor: 0xa855f7,
    accentColor: 0x38bdf8,
    attackInterval: 2400,
    emotions: EMOTION_ORDER
  }
};

/**
 * Cooperative Boss Encounter Controller:
 * - Boss projects a Target Emotion Shield.
 * - Player 1 switches to the matching Emotion to crack the shield & stun the boss.
 * - Player 2 stomps or triggers Special Ability to deal damage!
 */
export default class BossManager {
  constructor(scene, player, sceneToken) {
    this.scene = scene;
    this.player = player;
    this.sceneToken = sceneToken;

    this.active = false;
    this.boss = null;
    this.projectiles = [];
    this.onVictory = null;
    this.hpBarFill = null;
    this.hudContainer = null;
    this.attackTimer = 0;
    this.stunUntil = 0;
    this.targetEmotion = 'happy';
    this.emotionIndex = 0;
  }

  spawnBoss(bossId, arenaX, arenaY, onVictory) {
    this.cleanup();
    const profile = BOSS_PROFILES[bossId] || BOSS_PROFILES.cloud_cracker;
    this.profile = profile;
    this.hp = profile.maxHp;
    this.maxHp = profile.maxHp;
    this.arenaX = arenaX;
    this.arenaY = arenaY;
    this.onVictory = onVictory;
    this.active = true;
    this.emotionIndex = 0;
    this.targetEmotion = profile.emotions[0];
    this.stunUntil = 0;
    this.attackTimer = 1400;

    // Build visual boss container
    this.boss = this.scene.add.container(arenaX, arenaY - 90).setDepth(22);
    const shield = this.scene.add.circle(0, 0, 58, EMOTIONS[this.targetEmotion].color, 0.25)
      .setStrokeStyle(4, EMOTIONS[this.targetEmotion].color);
    const body = this.scene.add.circle(0, 0, 40, profile.bodyColor).setStrokeStyle(4, 0x0f172a);
    const crown = this.scene.add.triangle(0, -44, -18, 12, 0, -14, 18, 12, profile.accentColor);
    const eyeL = this.scene.add.circle(-14, -8, 8, 0xffffff);
    const eyeR = this.scene.add.circle(14, -8, 8, 0xffffff);
    const pupilL = this.scene.add.circle(-14, -8, 4, 0x0f172a);
    const pupilR = this.scene.add.circle(14, -8, 4, 0x0f172a);
    const promptBg = this.scene.add
      .rectangle(0, -82, 168, 30, 0x0f172a, 0.88)
      .setStrokeStyle(2, EMOTIONS[this.targetEmotion].color);
    const promptText = this.scene.add
      .text(0, -82, '', {
        fontFamily: 'Nunito',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff'
      })
      .setOrigin(0.5);

    this.boss.add([shield, body, crown, eyeL, eyeR, pupilL, pupilR, promptBg, promptText]);
    this.boss.shield = shield;
    this.boss.bodyCircle = body;
    this.boss.promptBg = promptBg;
    this.boss.promptText = promptText;

    // Floating HP bar at top-center
    this.hudContainer = this.scene.add.container(this.scene.cameras.main.width / 2, 74)
      .setScrollFactor(0)
      .setDepth(120);
    const barBg = this.scene.add.rectangle(0, 0, 320, 18, 0x0f172a, 0.85).setStrokeStyle(2, 0xffffff, 0.4);
    this.hpBarFill = this.scene.add.rectangle(-156, 0, 312, 12, 0xff4d6d).setOrigin(0, 0.5);
    const bossTitle = this.scene.add
      .text(0, -20, `BOSS: ${profile.name.toUpperCase()}`, {
        fontFamily: 'Fredoka',
        fontSize: '18px',
        color: '#fde047',
        stroke: '#09061a',
        strokeThickness: 4
      })
      .setOrigin(0.5);
    this.hudContainer.add([barBg, this.hpBarFill, bossTitle]);

    this.refreshShieldPrompt();
    audioManager.playMusic('boss', this.sceneToken);
  }

  refreshShieldPrompt() {
    if (!this.boss) return;
    const isStunned = this.scene.time.now < this.stunUntil;
    const emo = EMOTIONS[this.targetEmotion];

    if (isStunned) {
      this.boss.shield.setVisible(false);
      this.boss.promptBg.setStrokeStyle(2, 0x4ade80);
      this.boss.promptText.setText('STUNNED! JUMP / ABILITY!');
      this.boss.promptText.setColor('#4ade80');
    } else {
      this.boss.shield.setVisible(true);
      this.boss.shield.setFillStyle(emo.color, 0.24);
      this.boss.shield.setStrokeStyle(4, emo.color);
      this.boss.promptBg.setStrokeStyle(2, emo.color);
      this.boss.promptText.setText(`P1: ${emo.icon} ${emo.label.toUpperCase()} (${emo.keyHint})`);
      this.boss.promptText.setColor('#ffffff');
    }
  }

  onEmotionMatched(emotionId) {
    if (!this.active || !this.boss) return;
    const now = this.scene.time.now;
    if (now < this.stunUntil) return;
    if (emotionId !== this.targetEmotion) return;

    // P1 breaks the boss's shield!
    this.stunUntil = now + 4500;
    this.refreshShieldPrompt();
    audioManager.playSwitch(this.sceneToken);
    webFX.triggerRipple(EMOTIONS[emotionId].hex, 0.65, 0.4);

    // Drop a helpful star/orb burst
    this.scene.tweens.add({
      targets: this.boss,
      angle: 12,
      duration: 90,
      yoyo: true,
      repeat: 3
    });
  }

  tryDamageFromPlayer(isAbility = false) {
    if (!this.active || !this.boss) return false;
    const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.boss.x, this.boss.y);
    const maxDist = isAbility ? 175 : 88;
    if (dist > maxDist) return false;

    const now = this.scene.time.now;
    const isStunned = now < this.stunUntil;

    if (!isStunned && !isAbility) {
      // Bounce player away safely with hint
      this.player.body.setVelocity(-180, -360);
      return false;
    }

    const dmg = isStunned ? (isAbility ? 2 : 1) : 1;
    this.hp = Math.max(0, this.hp - dmg);
    audioManager.playBossHit(this.sceneToken);
    webFX.triggerShellShake();

    if (this.player.body.velocity.y > 0) {
      this.player.body.setVelocityY(-440);
    }

    this.hpBarFill.width = Math.max(0, (this.hp / this.maxHp) * 312);

    this.scene.tweens.add({
      targets: this.boss.bodyCircle,
      alpha: 0.3,
      duration: 70,
      yoyo: true,
      repeat: 3
    });

    if (this.hp <= 0) {
      this.defeatBoss();
      return true;
    }

    // Rotate to next target emotion after stun ends
    this.stunUntil = 0;
    this.emotionIndex = (this.emotionIndex + 1) % this.profile.emotions.length;
    this.targetEmotion = this.profile.emotions[this.emotionIndex];
    this.refreshShieldPrompt();
    return true;
  }

  defeatBoss() {
    if (!this.active) return;
    this.active = false;
    const bx = this.boss.x;
    const by = this.boss.y;
    const cb = this.onVictory;

    audioManager.playBossDefeated(this.sceneToken);
    webFX.triggerFlash('rgba(250, 204, 21, 0.35)');

    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16;
      const p = this.scene.add.star(bx, by, 5, 4, 10, 0xfde047).setDepth(35);
      this.scene.tweens.add({
        targets: p,
        x: bx + Math.cos(ang) * 140,
        y: by + Math.sin(ang) * 140,
        alpha: 0,
        rotation: 4,
        duration: 600,
        onComplete: () => p.destroy()
      });
    }

    this.cleanup();
    if (cb) cb(bx, by);
  }

  update(time, delta, currentEmotion) {
    if (!this.active || !this.boss) return;

    const now = this.scene.time.now;
    const isStunned = now < this.stunUntil;

    // Check if P1 currently matches the boss's shield while nearby
    const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.boss.x, this.boss.y);
    if (!isStunned && dist < 460 && currentEmotion === this.targetEmotion) {
      this.onEmotionMatched(currentEmotion);
    }

    this.refreshShieldPrompt();

    if (!isStunned) {
      this.boss.x = this.arenaX + Math.sin(time * 0.0018) * 110;
      this.boss.y = this.arenaY - 95 + Math.cos(time * 0.0028) * 28;

      this.attackTimer -= delta;
      if (this.attackTimer <= 0 && dist < 560) {
        this.attackTimer = this.profile.attackInterval;
        this.fireProjectile();
      }
    }

    // Stomp check from Player 2
    if (
      this.player.body.velocity.y > 40 &&
      this.player.y < this.boss.y - 10 &&
      dist < 64
    ) {
      this.tryDamageFromPlayer(false);
    }

    // Update boss projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      if (!proj || !proj.active) {
        this.projectiles.splice(i, 1);
        continue;
      }
      proj.x += proj.vx * (delta / 1000);
      proj.y += proj.vy * (delta / 1000);
      proj.life -= delta;

      const hitDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, proj.x, proj.y);
      if (hitDist < 34) {
        this.player.takeDamage(proj.vx >= 0 ? 180 : -180);
        proj.destroy();
        this.projectiles.splice(i, 1);
        continue;
      }

      if (proj.life <= 0) {
        proj.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }

  fireProjectile() {
    if (!this.boss) return;
    audioManager.playBossAttack(this.sceneToken);
    const angle = Phaser.Math.Angle.Between(this.boss.x, this.boss.y, this.player.x, this.player.y);
    const speed = 235;
    const proj = this.scene.add
      .circle(this.boss.x, this.boss.y, 12, this.profile.accentColor, 0.95)
      .setStrokeStyle(3, 0xffffff)
      .setDepth(24);
    proj.vx = Math.cos(angle) * speed;
    proj.vy = Math.sin(angle) * speed;
    proj.life = 3200;
    this.projectiles.push(proj);
  }

  cleanup() {
    audioManager.stopBossAudio();
    this.active = false;
    for (const p of this.projectiles) {
      if (p && p.active) p.destroy();
    }
    this.projectiles = [];
    if (this.boss) {
      this.boss.destroy();
      this.boss = null;
    }
    if (this.hudContainer) {
      this.hudContainer.destroy();
      this.hudContainer = null;
    }
  }
}
