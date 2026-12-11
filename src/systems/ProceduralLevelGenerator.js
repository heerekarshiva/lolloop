import Phaser from 'phaser';
import { EMOTIONS, EMOTION_ORDER, ENVIRONMENTS } from '../config/gameConfig.js';
import audioManager from './AudioManager.js';

/**
 * Pattern-based procedural generator for Unlimited Adventure Mode.
 * Builds reachable platform chunks, emotion switches/bridges, phantom shortcuts,
 * hazards, optional checkpoints, collectibles, and culls all objects behind the camera.
 */
export default class ProceduralLevelGenerator {
  constructor(
    scene,
    player,
    difficultyManager,
    collectibleManager,
    checkpointManager,
    environmentManager,
    sceneToken
  ) {
    this.scene = scene;
    this.player = player;
    this.difficulty = difficultyManager;
    this.collectibles = collectibleManager;
    this.checkpoints = checkpointManager;
    this.envManager = environmentManager;
    this.sceneToken = sceneToken;

    this.platforms = [];
    this.movingPlatforms = [];
    this.switches = [];
    this.phantomPlatforms = [];
    this.hazards = [];
    this.decorations = [];

    this.frontierX = 480;
    this.lastY = 540;
    this.chunkCount = 0;
    this.lastPattern = -1;
  }

  createStarterZone() {
    const env = this.envManager.getConfig();
    this.spawnPlatform(200, 560, 420, 34, env);
    this.frontierX = 410;
    this.lastY = 540;
    for (let i = 0; i < 6; i++) {
      this.generateNextChunk();
    }
  }

  spawnPlatform(x, y, w, h = 26, env = this.envManager.getConfig()) {
    const rect = this.scene.add
      .rectangle(x, y, w, h, env.platformFill)
      .setStrokeStyle(3, env.platformStroke)
      .setDepth(5);
    const trim = this.scene.add
      .rectangle(x, y - h / 2 + 5, w - 6, 7, env.platformTrim, 0.85)
      .setDepth(6);
    this.scene.physics.add.existing(rect, true);
    const collider = this.scene.physics.add.collider(this.player, rect);
    const p = { rect, trim, collider, x, y, w };
    this.platforms.push(p);
    return p;
  }

  spawnMovingPlatform(x, y, w, rangeX, rangeY, speed, env = this.envManager.getConfig()) {
    const rect = this.scene.add
      .rectangle(x, y, w, 24, env.platformTrim)
      .setStrokeStyle(3, env.platformStroke)
      .setDepth(6);
    this.scene.physics.add.existing(rect, false);
    rect.body.setImmovable(true);
    rect.body.setAllowGravity(false);
    const collider = this.scene.physics.add.collider(this.player, rect);

    const mp = {
      rect,
      collider,
      originX: x,
      originY: y,
      rangeX,
      rangeY,
      speed,
      prevX: x
    };
    this.movingPlatforms.push(mp);
    return mp;
  }

  spawnEmotionSwitch(x, y, requiredEmotion, onActivate) {
    const emo = EMOTIONS[requiredEmotion];
    const base = this.scene.add
      .circle(x, y, 20, emo.color, 0.25)
      .setStrokeStyle(3, emo.color)
      .setDepth(8);
    const core = this.scene.add.circle(x, y, 9, emo.color, 0.95).setDepth(9);
    const label = this.scene.add
      .text(x, y - 32, `${emo.icon} ${emo.label} (${emo.keyHint})`, {
        fontFamily: 'Nunito',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#09061aaa',
        padding: { x: 5, y: 2 }
      })
      .setOrigin(0.5)
      .setDepth(11);

    const sw = { x, y, requiredEmotion, activated: false, base, core, label, onActivate };
    this.switches.push(sw);
    return sw;
  }

  spawnPhantomPlatform(x, y, w) {
    const rect = this.scene.add
      .rectangle(x, y, w, 22, 0xa855f7, 0.22)
      .setStrokeStyle(2, 0xc084fc)
      .setDepth(5);
    this.scene.physics.add.existing(rect, true);
    const ph = { rect, solid: false, collider: null };
    ph.collider = this.scene.physics.add.collider(this.player, rect, null, () => ph.solid);
    this.phantomPlatforms.push(ph);
    return ph;
  }

  spawnHazard(x, y, kind, moveRange, env) {
    const rect = this.scene.add
      .rectangle(x, y, kind === 'lava_vent' ? 48 : 30, kind === 'lava_vent' ? 20 : 30, env.hazardColor, 0.92)
      .setStrokeStyle(2, 0xffffff)
      .setDepth(7);
    const hz = { rect, kind, originX: x, moveRange, cooled: false };
    this.hazards.push(hz);
    return hz;
  }

  generateNextChunk() {
    const params = this.difficulty.getParams();
    const env = this.envManager.getConfig();
    this.chunkCount += 1;

    // Choose a pattern different from the previous one
    const patterns = [0, 1, 2, 3, 4].filter((p) => p !== this.lastPattern);
    const pattern = patterns[Math.floor(Math.random() * patterns.length)];
    this.lastPattern = pattern;

    const gap = Phaser.Math.Between(params.minGapX, params.maxGapX);
    const width = Phaser.Math.Between(params.minWidth, params.maxWidth);
    const deltaY = Phaser.Math.Between(-params.maxStepUp, 85);
    const nextY = Phaser.Math.Clamp(this.lastY + deltaY, 270, 585);
    const centerX = this.frontierX + gap + width / 2;

    if (pattern === 0) {
      // Classic island + collectibles arc
      this.spawnPlatform(centerX, nextY, width, 26, env);
      this.collectibles.spawnCollectible(centerX - 30, nextY - 54, 'crystal');
      this.collectibles.spawnCollectible(centerX + 30, nextY - 54, 'crystal');
      if (Math.random() < 0.25) {
        this.collectibles.spawnCollectible(centerX, nextY - 96, 'orb');
      }
    } else if (pattern === 1 && Math.random() < params.movingChance + 0.35) {
      // Moving bridge + safe recovery platform
      const mw = Math.max(115, width - 35);
      this.spawnMovingPlatform(centerX, nextY, mw, 55, 0, params.hazardSpeed, env);
      this.collectibles.spawnCollectible(centerX, nextY - 62, 'token');
      this.frontierX = centerX + mw / 2 + 55;
      this.lastY = nextY;
      return;
    } else if (pattern === 2 && Math.random() < params.puzzleChance + 0.3) {
      // Cooperative Emotion Switch + Bonus High Star Bridge (always has safe lower path!)
      this.spawnPlatform(centerX, nextY, width + 40, 26, env);
      const emoId = EMOTION_ORDER[Math.floor(Math.random() * EMOTION_ORDER.length)];
      this.spawnEmotionSwitch(centerX - 30, nextY - 36, emoId, () => {
        // Spawns a rewarding bonus bridge & Star above!
        this.spawnPlatform(centerX + 110, nextY - 70, 130, 22, env);
        this.collectibles.spawnCollectible(centerX + 110, nextY - 115, 'star');
        this.scene.events.emit('unlimited:switchActivated', emoId);
      });
      this.collectibles.spawnCollectible(centerX + 45, nextY - 54, 'crystal');
    } else if (pattern === 3) {
      // High Scared Phantom Shortcut + Safe Lower Platform
      this.spawnPlatform(centerX, Math.min(585, nextY + 35), width, 26, env);
      this.spawnPhantomPlatform(centerX, Math.max(220, nextY - 75), 140);
      this.collectibles.spawnCollectible(centerX, Math.max(170, nextY - 125), 'star');
      this.collectibles.spawnCollectible(centerX, Math.min(535, nextY - 15), 'crystal');
    } else {
      // Platform with avoidable hazard / coolable vent
      const safeWidth = Math.max(200, width + 40);
      this.spawnPlatform(centerX, nextY, safeWidth, 26, env);
      if (Math.random() < params.hazardChance + 0.25) {
        const hzKind = env.id === 'lava_world' ? 'lava_vent' : 'spinner';
        this.spawnHazard(centerX, nextY - 24, hzKind, hzKind === 'spinner' ? 50 : 0, env);
      }
      this.collectibles.spawnCollectible(centerX - 65, nextY - 54, 'crystal');
      this.collectibles.spawnCollectible(centerX + 65, nextY - 54, 'crystal');
      if (Math.random() < 0.16) {
        this.collectibles.spawnCollectible(centerX, nextY - 105, 'heart');
      }
    }

    // Periodic Checkpoints every 7 chunks
    if (this.chunkCount % 7 === 0) {
      this.checkpoints.spawnCheckpoint(centerX + width * 0.28, nextY - 13);
    }

    this.frontierX = centerX + width / 2;
    this.lastY = nextY;
  }

  spawnBossArenaPlatform(x, y) {
    const env = this.envManager.getConfig();
    this.spawnPlatform(x, y, 700, 34, env);
    this.spawnPlatform(x - 210, y - 105, 125, 20, env);
    this.spawnPlatform(x + 210, y - 105, 125, 20, env);
    this.collectibles.spawnCollectible(x - 210, y - 150, 'heart');
    this.frontierX = x + 350;
    this.lastY = y - 20;
  }

  update(time, delta, currentEmotion, camScrollX) {
    // Generate ahead of camera
    while (this.frontierX < camScrollX + 1850) {
      this.generateNextChunk();
    }

    const cullBeforeX = camScrollX - 420;

    // Cull static platforms
    for (let i = this.platforms.length - 1; i >= 0; i--) {
      const p = this.platforms[i];
      if (p.x + p.w / 2 < cullBeforeX) {
        if (p.collider) this.scene.physics.world.removeCollider(p.collider);
        p.rect.destroy();
        p.trim.destroy();
        this.platforms.splice(i, 1);
      }
    }

    // Update & cull moving platforms
    for (let i = this.movingPlatforms.length - 1; i >= 0; i--) {
      const mp = this.movingPlatforms[i];
      if (mp.originX + mp.rangeX + 120 < cullBeforeX) {
        if (mp.collider) this.scene.physics.world.removeCollider(mp.collider);
        mp.rect.destroy();
        this.movingPlatforms.splice(i, 1);
        continue;
      }
      mp.prevX = mp.rect.x;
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

    // Update & cull switches
    for (let i = this.switches.length - 1; i >= 0; i--) {
      const sw = this.switches[i];
      if (sw.x < cullBeforeX) {
        sw.base.destroy();
        sw.core.destroy();
        sw.label.destroy();
        this.switches.splice(i, 1);
        continue;
      }
      if (!sw.activated) {
        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, sw.x, sw.y);
        if (dist < 62 && currentEmotion === sw.requiredEmotion) {
          sw.activated = true;
          sw.core.setFillStyle(0x4ade80, 1);
          sw.base.setStrokeStyle(3, 0x4ade80);
          sw.label.setText('BONUS UNLOCKED!');
          sw.label.setColor('#4ade80');
          audioManager.playSwitch(this.sceneToken);
          if (sw.onActivate) sw.onActivate();
        }
      }
    }

    // Update & cull phantom platforms
    const scaredActive = currentEmotion === 'scared';
    for (let i = this.phantomPlatforms.length - 1; i >= 0; i--) {
      const ph = this.phantomPlatforms[i];
      if (ph.rect.x + 100 < cullBeforeX) {
        if (ph.collider) this.scene.physics.world.removeCollider(ph.collider);
        ph.rect.destroy();
        this.phantomPlatforms.splice(i, 1);
        continue;
      }
      ph.solid = scaredActive;
      ph.rect.setAlpha(scaredActive ? 0.92 : 0.18);
    }

    // Update & cull hazards
    const sadActive = currentEmotion === 'sad';
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      if (hz.originX + 100 < cullBeforeX) {
        hz.rect.destroy();
        this.hazards.splice(i, 1);
        continue;
      }
      if (hz.moveRange > 0) {
        hz.rect.x = hz.originX + Math.sin(time * 0.0024) * hz.moveRange;
      }
      if (hz.kind === 'lava_vent') {
        hz.cooled = sadActive;
        hz.rect.setFillStyle(sadActive ? 0x38bdf8 : 0xff4500, 0.9);
      }
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, hz.rect.x, hz.rect.y);
      if (dist < 34) {
        if (hz.kind === 'lava_vent' && hz.cooled) {
          if (this.player.body.velocity.y >= -100) {
            this.player.body.setVelocityY(-620);
          }
        } else {
          this.player.takeDamage(this.player.x < hz.rect.x ? -180 : 180);
        }
      }
    }
  }

  destroyAll() {
    for (const p of this.platforms) {
      if (p.collider) this.scene.physics.world.removeCollider(p.collider);
      p.rect.destroy();
      p.trim.destroy();
    }
    for (const mp of this.movingPlatforms) {
      if (mp.collider) this.scene.physics.world.removeCollider(mp.collider);
      mp.rect.destroy();
    }
    for (const sw of this.switches) {
      sw.base.destroy();
      sw.core.destroy();
      sw.label.destroy();
    }
    for (const ph of this.phantomPlatforms) {
      if (ph.collider) this.scene.physics.world.removeCollider(ph.collider);
      ph.rect.destroy();
    }
    for (const hz of this.hazards) {
      hz.rect.destroy();
    }
    this.platforms = [];
    this.movingPlatforms = [];
    this.switches = [];
    this.phantomPlatforms = [];
    this.hazards = [];
  }
}
