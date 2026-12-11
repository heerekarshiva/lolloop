import Phaser from 'phaser';
import audioManager from './AudioManager.js';

/**
 * Manages collectible items (Emotion Crystals, Energy Orbs, Ability Tokens,
 * Bonus Stars, Heart Orbs) with clean culling and magnetic/sparkle feedback.
 */
export default class CollectibleManager {
  constructor(scene, player, sceneToken) {
    this.scene = scene;
    this.player = player;
    this.sceneToken = sceneToken;
    this.items = [];
  }

  spawnCollectible(x, y, kind = 'crystal', extraData = {}) {
    const cfgMap = {
      crystal: { color: 0x38bdf8, stroke: 0xe0f2fe, radius: 11, points: 25 },
      orb: { color: 0x4ade80, stroke: 0xdcfce7, radius: 10, points: 35 },
      token: { color: 0xc084fc, stroke: 0xf3e8ff, radius: 13, points: 60 },
      star: { color: 0xfacc15, stroke: 0xfef9c3, radius: 14, points: 150 },
      heart: { color: 0xfb7185, stroke: 0xffe4e6, radius: 12, points: 50 }
    };
    const cfg = cfgMap[kind] || cfgMap.crystal;

    let sprite;
    if (kind === 'star') {
      sprite = this.scene.add.star(x, y, 5, 7, cfg.radius, cfg.color).setStrokeStyle(2, cfg.stroke);
    } else if (kind === 'crystal') {
      sprite = this.scene.add
        .polygon(x, y, [0, -13, 10, 0, 0, 13, -10, 0], cfg.color)
        .setStrokeStyle(2, cfg.stroke);
    } else if (kind === 'token') {
      sprite = this.scene.add
        .circle(x, y, cfg.radius, cfg.color)
        .setStrokeStyle(2.5, cfg.stroke);
    } else {
      sprite = this.scene.add
        .circle(x, y, cfg.radius, cfg.color)
        .setStrokeStyle(2, cfg.stroke);
    }

    sprite.setDepth(14);
    sprite.kind = kind;
    sprite.points = cfg.points;
    sprite.baseY = y;
    sprite.phase = Math.random() * Math.PI * 2;
    sprite.collected = false;
    sprite.extraData = extraData;

    this.items.push(sprite);
    return sprite;
  }

  update(time, cullBeforeX = -99999, onCollect = null) {
    const px = this.player.x;
    const py = this.player.y;

    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (!item || !item.active) {
        this.items.splice(i, 1);
        continue;
      }

      if (item.x < cullBeforeX) {
        item.destroy();
        this.items.splice(i, 1);
        continue;
      }

      item.y = item.baseY + Math.sin(time * 0.004 + item.phase) * 5;
      if (item.kind === 'star' || item.kind === 'crystal') {
        item.rotation = Math.sin(time * 0.003 + item.phase) * 0.18;
      }

      const dist = Phaser.Math.Distance.Between(px, py, item.x, item.y);
      if (!item.collected && dist < 44) {
        item.collected = true;
        audioManager.playCollectible(item.kind, this.sceneToken);
        this.playPickupBurst(item.x, item.y, item.kind);

        const payload = {
          kind: item.kind,
          points: item.points,
          x: item.x,
          y: item.y,
          extraData: item.extraData
        };

        if (item.kind === 'heart') {
          this.player.heal(1);
        }

        item.destroy();
        this.items.splice(i, 1);

        if (onCollect) onCollect(payload);
        this.scene.events.emit('collectible:picked', payload);
      }
    }
  }

  playPickupBurst(x, y, kind) {
    const color = kind === 'star' ? 0xfacc15 : kind === 'heart' ? 0xfb7185 : 0x67e8f9;
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6;
      const p = this.scene.add.circle(x, y, 4, color, 0.95).setDepth(28);
      this.scene.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * 28,
        y: y + Math.sin(ang) * 28,
        alpha: 0,
        scale: 0.2,
        duration: 280,
        onComplete: () => p.destroy()
      });
    }
  }

  destroyAll() {
    for (const item of this.items) {
      if (item && item.active) item.destroy();
    }
    this.items = [];
  }
}
