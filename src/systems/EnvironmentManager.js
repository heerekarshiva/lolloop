import Phaser from 'phaser';
import { ENVIRONMENTS, GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import audioManager from './AudioManager.js';

/**
 * Manages the 4 themed environments (Fantasy Island, Candy World, Lava World,
 * Magical Forest), parallax backdrops, smooth transitions in Unlimited Mode,
 * and ambient particle pools without memory leaks.
 */
export default class EnvironmentManager {
  constructor(scene, initialEnv = 'fantasy_island', sceneToken = null) {
    this.scene = scene;
    this.currentEnvId = initialEnv;
    this.sceneToken = sceneToken;

    this.bgPrimary = null;
    this.bgSecondary = null;
    this.tintOverlay = null;
    this.ambientParticles = [];
    this.lastCamX = 0;

    this.createBackdrop();
    this.applyEnvironment(initialEnv, true);
  }

  createBackdrop() {
    const cfg = ENVIRONMENTS[this.currentEnvId];
    this.bgPrimary = this.scene.add
      .image(GAME_WIDTH / 2, GAME_HEIGHT / 2, cfg.bgKey)
      .setScrollFactor(0)
      .setDepth(-30);
    this.fitCover(this.bgPrimary);

    this.bgSecondary = this.scene.add
      .image(GAME_WIDTH / 2, GAME_HEIGHT / 2, cfg.bgKey)
      .setScrollFactor(0)
      .setDepth(-29)
      .setAlpha(0);
    this.fitCover(this.bgSecondary);

    this.tintOverlay = this.scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x09061a, 0.18)
      .setScrollFactor(0)
      .setDepth(-28);

    // Fixed small pool of ambient floating particles (reused, never leaks!)
    for (let i = 0; i < 22; i++) {
      const p = this.scene.add
        .circle(
          Math.random() * GAME_WIDTH,
          Math.random() * GAME_HEIGHT,
          2 + Math.random() * 3.5,
          cfg.particleColor,
          0.35 + Math.random() * 0.45
        )
        .setScrollFactor(0)
        .setDepth(-20);
      p.vx = -15 - Math.random() * 25;
      p.vy = (Math.random() - 0.5) * 20;
      this.ambientParticles.push(p);
    }
  }

  fitCover(img) {
    const scaleX = GAME_WIDTH / img.width;
    const scaleY = GAME_HEIGHT / img.height;
    const scale = Math.max(scaleX, scaleY) * 1.08;
    img.setScale(scale);
  }

  getConfig() {
    return ENVIRONMENTS[this.currentEnvId];
  }

  applyEnvironment(envId, instant = false) {
    const cfg = ENVIRONMENTS[envId] || ENVIRONMENTS.fantasy_island;
    this.currentEnvId = cfg.id;
    audioManager.startAmbience(cfg.id, this.sceneToken);

    for (const p of this.ambientParticles) {
      p.setFillStyle(cfg.particleColor, 0.45 + Math.random() * 0.35);
      p.vy = cfg.id === 'lava_world' ? -28 - Math.random() * 25 : (Math.random() - 0.5) * 22;
    }

    if (instant) {
      this.bgPrimary.setTexture(cfg.bgKey);
      this.fitCover(this.bgPrimary);
      this.bgSecondary.setAlpha(0);
      return;
    }

    this.bgSecondary.setTexture(cfg.bgKey);
    this.fitCover(this.bgSecondary);
    this.bgSecondary.setAlpha(0);

    this.scene.tweens.add({
      targets: this.bgSecondary,
      alpha: 1,
      duration: 950,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (!this.bgPrimary || !this.bgPrimary.scene) return;
        this.bgPrimary.setTexture(cfg.bgKey);
        this.fitCover(this.bgPrimary);
        this.bgSecondary.setAlpha(0);
      }
    });

    this.scene.events.emit('environment:changed', cfg);
  }

  update(delta, camScrollX = 0) {
    const dt = delta / 1000;
    const dx = camScrollX - this.lastCamX;
    this.lastCamX = camScrollX;

    // Gentle parallax drift
    if (this.bgPrimary) {
      const offset = Phaser.Math.Clamp((camScrollX * 0.018) % 36, -36, 36);
      this.bgPrimary.x = GAME_WIDTH / 2 - offset * 0.5;
    }

    for (const p of this.ambientParticles) {
      p.x += p.vx * dt - dx * 0.18;
      p.y += p.vy * dt;

      if (p.x < -10) p.x = GAME_WIDTH + 10;
      if (p.x > GAME_WIDTH + 10) p.x = -10;
      if (p.y < -10) p.y = GAME_HEIGHT + 10;
      if (p.y > GAME_HEIGHT + 10) p.y = -10;
    }
  }

  destroy() {
    for (const p of this.ambientParticles) {
      p.destroy();
    }
    this.ambientParticles = [];
  }
}
