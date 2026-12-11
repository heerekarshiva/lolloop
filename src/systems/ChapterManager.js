import Phaser from 'phaser';
import { CHAPTERS, EMOTIONS, ENVIRONMENTS } from '../config/gameConfig.js';
import audioManager from './AudioManager.js';

/**
 * Builds handcrafted playable levels for Chapters 1-4:
 * - Solid platforms & moving platforms
 * - Emotion Switches (Happy/Angry/Excited/Sad) that extend bridges or open gates
 * - Scared Phantom Paths (only solid & clearly visible when P1 chooses Scared)
 * - Lava Vents / Moving Hazards (cooled into safe boost pads when P1 chooses Sad)
 * - Power Blocks (shattered by Angry or Special Ability)
 * - Boss Arena & Emotion Core Fragment reward
 */
export default class ChapterManager {
  constructor(scene, player, collectibleManager, missionManager, bossManager, sceneToken) {
    this.scene = scene;
    this.player = player;
    this.collectibleManager = collectibleManager;
    this.missionManager = missionManager;
    this.bossManager = bossManager;
    this.sceneToken = sceneToken;

    this.platforms = scene.physics.add.staticGroup();
    this.movingPlatforms = [];
    this.switches = [];
    this.phantomPlatforms = [];
    this.gates = [];
    this.hazards = [];
    this.breakableBlocks = [];
    this.fragmentPickup = null;
    this.worldWidth = 3800;
    this.respawnPoint = { x: 140, y: 470 };
  }

  buildChapter(chapterId, onFragmentCollected) {
    this.chapter = CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
    this.env = ENVIRONMENTS[this.chapter.environment];
    this.onFragmentCollected = onFragmentCollected;

    // Physics collision setup
    this.scene.physics.add.collider(this.player, this.platforms);

    if (chapterId === 1) this.buildChapter1();
    else if (chapterId === 2) this.buildChapter2();
    else if (chapterId === 3) this.buildChapter3();
    else this.buildChapter4();

    // Collide with gates & breakable blocks
    for (const gate of this.gates) {
      this.scene.physics.add.collider(this.player, gate.rect, null, () => !gate.opened);
    }
    for (const blk of this.breakableBlocks) {
      this.scene.physics.add.collider(this.player, blk.rect, null, () => !blk.broken);
    }
    for (const ph of this.phantomPlatforms) {
      this.scene.physics.add.collider(this.player, ph.rect, null, () => ph.solid);
    }
  }

  addPlatform(x, y, w, h = 28) {
    const rect = this.scene.add
      .rectangle(x, y, w, h, this.env.platformFill)
      .setStrokeStyle(3, this.env.platformStroke)
      .setDepth(5);
    const trim = this.scene.add
      .rectangle(x, y - h / 2 + 5, w - 6, 7, this.env.platformTrim, 0.85)
      .setDepth(6);
    this.scene.physics.add.existing(rect, true);
    this.platforms.add(rect);
    return { rect, trim };
  }

  addMovingPlatform(x, y, w, rangeX = 120, speed = 1.4, rangeY = 0) {
    const rect = this.scene.add
      .rectangle(x, y, w, 24, this.env.platformTrim)
      .setStrokeStyle(3, this.env.platformStroke)
      .setDepth(6);
    this.scene.physics.add.existing(rect, false);
    rect.body.setImmovable(true);
    rect.body.setAllowGravity(false);
    this.scene.physics.add.collider(this.player, rect);

    const mp = { rect, originX: x, originY: y, rangeX, rangeY, speed, prevX: x, prevY: y };
    this.movingPlatforms.push(mp);
    return mp;
  }

  addEmotionSwitch(x, y, requiredEmotion, labelText, onActivate) {
    const emo = EMOTIONS[requiredEmotion];
    const base = this.scene.add
      .circle(x, y, 22, emo.color, 0.25)
      .setStrokeStyle(3, emo.color)
      .setDepth(8);
    const core = this.scene.add.circle(x, y, 10, emo.color, 0.95).setDepth(9);
    const label = this.scene.add
      .text(x, y - 34, `${emo.icon} ${emo.label} (${emo.keyHint})`, {
        fontFamily: 'Nunito',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#09061a99',
        padding: { x: 6, y: 3 }
      })
      .setOrigin(0.5)
      .setDepth(11);

    const sw = {
      x,
      y,
      requiredEmotion,
      activated: false,
      base,
      core,
      label,
      labelText,
      onActivate
    };
    this.switches.push(sw);
    return sw;
  }

  addEmotionGate(x, y, requiredEmotion, missionId = null) {
    const emo = EMOTIONS[requiredEmotion];
    const rect = this.scene.add
      .rectangle(x, y, 28, 120, emo.color, 0.85)
      .setStrokeStyle(3, 0xffffff)
      .setDepth(7);
    this.scene.physics.add.existing(rect, true);
    const label = this.scene.add
      .text(x, y - 76, `GATE: ${emo.icon} ${emo.label}`, {
        fontFamily: 'Nunito',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#09061acc',
        padding: { x: 6, y: 3 }
      })
      .setOrigin(0.5)
      .setDepth(12);

    const gate = { rect, label, requiredEmotion, opened: false, missionId };
    this.gates.push(gate);
    return gate;
  }

  addPhantomPlatform(x, y, w, missionId = null) {
    const rect = this.scene.add
      .rectangle(x, y, w, 24, 0xa855f7, 0.2)
      .setStrokeStyle(2, 0xc084fc)
      .setDepth(5);
    this.scene.physics.add.existing(rect, true);
    const ph = { rect, solid: false, revealedOnce: false, missionId };
    this.phantomPlatforms.push(ph);
    return ph;
  }

  addHazard(x, y, kind = 'lava_vent', moveRange = 0) {
    const isVent = kind === 'lava_vent';
    const rect = this.scene.add
      .rectangle(x, y, isVent ? 56 : 36, isVent ? 24 : 36, this.env.hazardColor, 0.9)
      .setStrokeStyle(2, 0xffffff)
      .setDepth(7);
    const hz = {
      rect,
      kind,
      originX: x,
      originY: y,
      moveRange,
      cooled: false
    };
    this.hazards.push(hz);
    return hz;
  }

  addBreakableBlock(x, y, missionId = null) {
    const rect = this.scene.add
      .rectangle(x, y, 48, 86, 0xb45309)
      .setStrokeStyle(3, 0xf59e0b)
      .setDepth(7);
    this.scene.physics.add.existing(rect, true);
    const label = this.scene.add
      .text(x, y - 56, 'SMASH / ANGRY', {
        fontFamily: 'Nunito',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde68a',
        backgroundColor: '#09061abb',
        padding: { x: 5, y: 2 }
      })
      .setOrigin(0.5)
      .setDepth(12);
    const blk = { rect, label, broken: false, missionId };
    this.breakableBlocks.push(blk);
    return blk;
  }

  // --- Handcrafted 4 Chapters ---

  buildChapter1() {
    this.worldWidth = 3500;
    this.addPlatform(220, 560, 400, 34);
    this.addPlatform(540, 500, 170);
    this.addPlatform(780, 450, 190);

    // Switch 1: Happy extends sky bridge
    this.addEmotionSwitch(800, 412, 'happy', 'Sky Bridge', () => {
      this.addPlatform(1010, 450, 180);
      this.missionManager.increment('move_emotion', 1);
    });

    this.addPlatform(1230, 420, 180);
    this.addMovingPlatform(1470, 420, 140, 85, 1.3);
    this.addPlatform(1720, 400, 210);

    // Switch 2: Angry opens power bridge
    this.addEmotionSwitch(1740, 362, 'angry', 'Power Ramp', () => {
      this.addPlatform(1960, 370, 180);
      this.missionManager.increment('move_emotion', 1);
    });

    this.addPlatform(2190, 420, 190);
    // Switch 3: Excited activates final bridge to Boss Arena
    this.addEmotionSwitch(2210, 382, 'excited', 'Boss Bridge', () => {
      this.addPlatform(2420, 440, 170);
      this.missionManager.increment('move_emotion', 1);
    });

    // Boss Arena
    this.addPlatform(2860, 520, 680, 36);
    this.addPlatform(2640, 410, 120, 20);
    this.addPlatform(3080, 410, 120, 20);

    // Crystals & Bonus Star
    [320, 540, 780, 1010, 1230, 1470, 1720, 1960, 2190, 2420].forEach((cx, i) => {
      this.collectibleManager.spawnCollectible(cx, i % 2 === 0 ? 370 : 330, 'crystal', {
        missionId: 'collect_crystals'
      });
    });
    this.collectibleManager.spawnCollectible(1230, 290, 'star');
    this.collectibleManager.spawnCollectible(2640, 360, 'heart');

    // Boss: Cloud Cracker
    this.bossArenaTriggerX = 2560;
    this.bossSpawned = false;
    this.bossConfig = { id: 'cloud_cracker', x: 2880, y: 500 };
  }

  buildChapter2() {
    this.worldWidth = 3700;
    this.addPlatform(200, 560, 360, 34);
    this.addPlatform(500, 500, 180);
    this.addMovingPlatform(740, 460, 130, 75, 1.6);
    this.addPlatform(990, 450, 220);

    this.addEmotionGate(1060, 376, 'happy', 'color_puzzles');
    this.addHazard(860, 445, 'candy_spinner', 70);

    this.addPlatform(1260, 420, 200);
    // Secret Scared route above for hidden Star!
    this.addPhantomPlatform(1260, 315, 140);
    this.addPhantomPlatform(1430, 255, 130);
    this.collectibleManager.spawnCollectible(1430, 205, 'star', { missionId: 'secret_route' });

    this.addMovingPlatform(1520, 440, 130, 0, 1.7, 65);
    this.addPlatform(1780, 430, 220);
    this.addEmotionGate(1850, 356, 'excited', 'color_puzzles');

    this.addPlatform(2080, 450, 220);
    this.addHazard(2120, 425, 'candy_spinner', 65);
    this.addPlatform(2370, 430, 220);
    this.addEmotionGate(2440, 356, 'angry', 'color_puzzles');

    // Boss Arena
    this.addPlatform(2920, 520, 700, 36);
    this.addPlatform(2700, 405, 125, 20);
    this.addPlatform(3140, 405, 125, 20);

    [300, 500, 740, 990, 1260, 1520, 1780, 2080, 2370].forEach((cx) => {
      this.collectibleManager.spawnCollectible(cx, 360, 'crystal');
    });
    this.collectibleManager.spawnCollectible(2700, 355, 'heart');

    this.bossArenaTriggerX = 2620;
    this.bossSpawned = false;
    this.bossConfig = { id: 'sugar_scrambler', x: 2940, y: 500 };
  }

  buildChapter3() {
    this.worldWidth = 3850;
    this.addPlatform(200, 560, 360, 34);
    this.addPlatform(510, 505, 200);
    this.addHazard(510, 478, 'lava_vent'); // Sad cools it!

    this.addPlatform(780, 460, 210);
    this.addEmotionSwitch(790, 422, 'sad', 'Cooling Gate', () => {
      this.addPlatform(1020, 440, 170);
      this.missionManager.increment('ancient_mechanisms', 1);
    });

    this.addPlatform(1250, 440, 220);
    this.addBreakableBlock(1310, 383, 'use_ability');

    this.addMovingPlatform(1530, 430, 130, 90, 1.7);
    this.addPlatform(1800, 410, 220);
    this.addEmotionSwitch(1810, 372, 'angry', 'Obsidian Lock', () => {
      this.addPlatform(2040, 410, 170);
      this.missionManager.increment('ancient_mechanisms', 1);
    });

    this.addPlatform(2280, 430, 220);
    this.addHazard(2280, 403, 'lava_vent');
    this.addEmotionSwitch(2350, 392, 'excited', 'Volcano Core Bridge', () => {
      this.addPlatform(2530, 450, 170);
      this.missionManager.increment('ancient_mechanisms', 1);
    });

    // Boss Arena
    this.addPlatform(3040, 520, 740, 36);
    this.addPlatform(2800, 400, 130, 20);
    this.addPlatform(3260, 400, 130, 20);

    [300, 510, 780, 1250, 1530, 1800, 2280, 2530].forEach((cx) => {
      this.collectibleManager.spawnCollectible(cx, 340, 'orb');
    });
    this.collectibleManager.spawnCollectible(1800, 270, 'star');
    this.collectibleManager.spawnCollectible(2800, 350, 'heart');

    this.bossArenaTriggerX = 2720;
    this.bossSpawned = false;
    this.bossConfig = { id: 'ember_golem', x: 3050, y: 500 };
  }

  buildChapter4() {
    this.worldWidth = 4000;
    this.addPlatform(200, 560, 360, 34);
    this.addPlatform(500, 505, 190);
    this.addEmotionSwitch(500, 467, 'happy', 'Harmony Shrine 1', () => {
      this.missionManager.increment('harmony_shrines', 1);
    });

    // Phantom path 1 (revealed by Scared!)
    this.addPhantomPlatform(740, 470, 150, 'phantom_paths');
    this.addPlatform(970, 445, 200);
    this.addEmotionSwitch(970, 407, 'sad', 'Harmony Shrine 2', () => {
      this.missionManager.increment('harmony_shrines', 1);
    });

    this.addMovingPlatform(1230, 435, 130, 85, 1.6);
    this.addPlatform(1500, 420, 210);
    this.addEmotionSwitch(1500, 382, 'angry', 'Harmony Shrine 3', () => {
      this.missionManager.increment('harmony_shrines', 1);
    });

    // Phantom path 2
    this.addPhantomPlatform(1770, 395, 160, 'phantom_paths');
    this.addPlatform(2020, 410, 220);
    this.addEmotionSwitch(2040, 372, 'excited', 'Harmony Shrine 4', () => {
      this.addPlatform(2270, 430, 170);
      this.missionManager.increment('harmony_shrines', 1);
    });

    this.addPlatform(2510, 455, 200);

    // Final Boss Arena: Glitch Keeper
    this.addPlatform(3080, 520, 760, 36);
    this.addPlatform(2840, 395, 130, 20);
    this.addPlatform(3320, 395, 130, 20);

    [300, 500, 740, 970, 1500, 1770, 2020, 2510].forEach((cx) => {
      this.collectibleManager.spawnCollectible(cx, 340, 'crystal');
    });
    this.collectibleManager.spawnCollectible(2020, 270, 'star');
    this.collectibleManager.spawnCollectible(2840, 345, 'heart');

    this.bossArenaTriggerX = 2740;
    this.bossSpawned = false;
    this.bossConfig = { id: 'glitch_keeper', x: 3090, y: 500 };
  }

  handleAbilityImpact(impactInfo) {
    for (const blk of this.breakableBlocks) {
      if (blk.broken) continue;
      const dist = Phaser.Math.Distance.Between(impactInfo.x, impactInfo.y, blk.rect.x, blk.rect.y);
      if (dist < impactInfo.radius + 35) {
        this.shatterBlock(blk);
      }
    }
    if (this.bossManager.active) {
      this.bossManager.tryDamageFromPlayer(true);
    }
    if (this.chapter.id === 3) {
      this.missionManager.increment('use_ability', 1);
    }
  }

  shatterBlock(blk) {
    blk.broken = true;
    blk.rect.setVisible(false);
    blk.label.setVisible(false);
    audioManager.playSwitch(this.sceneToken);
    if (blk.missionId) {
      this.missionManager.increment(blk.missionId, 1);
    }
    for (let i = 0; i < 8; i++) {
      const shard = this.scene.add
        .rectangle(blk.rect.x, blk.rect.y, 10, 10, 0xf59e0b)
        .setDepth(20);
      this.scene.tweens.add({
        targets: shard,
        x: shard.x + (Math.random() - 0.5) * 110,
        y: shard.y - 20 - Math.random() * 60,
        alpha: 0,
        rotation: 4,
        duration: 420,
        onComplete: () => shard.destroy()
      });
    }
  }

  spawnFragmentReward(x, y) {
    const orb = this.scene.add
      .star(x, y - 40, 6, 14, 26, 0xfde047)
      .setStrokeStyle(3, 0xffffff)
      .setDepth(30);
    const label = this.scene.add
      .text(x, y - 82, `TOUCH TO CLAIM: ${this.chapter.fragmentName.toUpperCase()}`, {
        fontFamily: 'Fredoka',
        fontSize: '16px',
        color: '#fef08a',
        stroke: '#09061a',
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(31);

    this.scene.tweens.add({
      targets: orb,
      y: y - 56,
      scale: 1.15,
      duration: 700,
      yoyo: true,
      repeat: -1
    });

    this.fragmentPickup = { orb, label, claimed: false };
  }

  update(time, delta, currentEmotion) {
    // Update moving platforms & carry player horizontally
    for (const mp of this.movingPlatforms) {
      mp.prevX = mp.rect.x;
      mp.prevY = mp.rect.y;
      mp.rect.x = mp.originX + Math.sin(time * 0.001 * mp.speed) * mp.rangeX;
      mp.rect.y = mp.originY + Math.cos(time * 0.001 * mp.speed) * mp.rangeY;
      mp.rect.body.updateFromGameObject();

      const dx = mp.rect.x - mp.prevX;
      if (
        this.player.body.blocked.down &&
        Math.abs(this.player.x - mp.rect.x) < mp.rect.width * 0.6 &&
        Math.abs(this.player.y + 30 - mp.rect.y) < 34
      ) {
        this.player.x += dx;
      }
    }

    // Emotion Switches
    for (const sw of this.switches) {
      if (sw.activated) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, sw.x, sw.y);
      if (dist < 62 && currentEmotion === sw.requiredEmotion) {
        sw.activated = true;
        sw.core.setFillStyle(0x4ade80, 1);
        sw.base.setStrokeStyle(3, 0x4ade80);
        sw.label.setText(`${sw.labelText} ACTIVATED!`);
        sw.label.setColor('#4ade80');
        audioManager.playSwitch(this.sceneToken);
        if (sw.onActivate) sw.onActivate();
      }
    }

    // Emotion Gates
    for (const gate of this.gates) {
      if (gate.opened) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, gate.rect.x, gate.rect.y);
      if (dist < 95 && currentEmotion === gate.requiredEmotion) {
        gate.opened = true;
        gate.rect.setAlpha(0.18);
        gate.label.setText('OPENED!');
        gate.label.setColor('#4ade80');
        audioManager.playSwitch(this.sceneToken);
        if (gate.missionId) this.missionManager.increment(gate.missionId, 1);
      }
    }

    // Breakable Blocks (Angry proximity smash or Special Ability)
    for (const blk of this.breakableBlocks) {
      if (blk.broken) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, blk.rect.x, blk.rect.y);
      if (dist < 72 && currentEmotion === 'angry') {
        this.shatterBlock(blk);
      }
    }

    // Phantom Paths (Scared makes solid & bright!)
    const scaredActive = currentEmotion === 'scared';
    for (const ph of this.phantomPlatforms) {
      ph.solid = scaredActive;
      ph.rect.setAlpha(scaredActive ? 0.92 : 0.16);
      if (scaredActive && !ph.revealedOnce) {
        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, ph.rect.x, ph.rect.y);
        if (dist < 240) {
          ph.revealedOnce = true;
          if (ph.missionId) this.missionManager.increment(ph.missionId, 1);
        }
      }
    }

    // Hazards & Lava Vents (Sad cools lava vents!)
    const sadActive = currentEmotion === 'sad';
    for (const hz of this.hazards) {
      if (hz.moveRange > 0) {
        hz.rect.x = hz.originX + Math.sin(time * 0.0022) * hz.moveRange;
      }
      if (hz.kind === 'lava_vent') {
        hz.cooled = sadActive;
        hz.rect.setFillStyle(sadActive ? 0x38bdf8 : 0xff4500, 0.9);
      }

      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, hz.rect.x, hz.rect.y);
      if (dist < 38) {
        if (hz.kind === 'lava_vent' && hz.cooled) {
          // Cooled steam vent acts as helpful upward bounce!
          if (this.player.body.velocity.y >= -100) {
            this.player.body.setVelocityY(-620);
          }
        } else {
          this.player.takeDamage(this.player.x < hz.rect.x ? -180 : 180);
        }
      }
    }

    // Boss Arena Trigger
    if (!this.bossSpawned && this.player.x >= this.bossArenaTriggerX) {
      this.bossSpawned = true;
      this.respawnPoint = { x: this.bossArenaTriggerX - 40, y: 430 };
      this.scene.events.emit('story:bossIntro', this.chapter.id);
      this.bossManager.spawnBoss(
        this.bossConfig.id,
        this.bossConfig.x,
        this.bossConfig.y,
        (bx, by) => {
          this.missionManager.increment('defeat_boss', 1);
          this.scene.events.emit('story:bossDefeated', this.chapter.id);
          this.spawnFragmentReward(bx, by + 55);
        }
      );
    }

    // Fragment pickup
    if (this.fragmentPickup && !this.fragmentPickup.claimed) {
      const dist = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        this.fragmentPickup.orb.x,
        this.fragmentPickup.orb.y
      );
      if (dist < 56) {
        this.fragmentPickup.claimed = true;
        audioManager.playCollectible('fragment', this.sceneToken);
        this.fragmentPickup.orb.destroy();
        this.fragmentPickup.label.destroy();
        if (this.onFragmentCollected) this.onFragmentCollected();
      }
    }
  }
}
