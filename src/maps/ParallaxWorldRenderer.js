import Phaser from 'phaser';
import { EMOTIONS_2D, GAME_HEIGHT, GAME_WIDTH } from '../config/worldCatalog.js';

/**
 * Renders rich multi-layer 2D cartoon environments in Phaser 3:
 * - Sky illustration + parallax drifting clouds + world-themed river/waterfall layer
 * - Cartoon platforms with glossy trims, jelly pads, ghost bridges, destructible walls
 * - Rotating Excited gears, Sad pressure plates, collectibles, checkpoints, boss & portal
 */
export default class ParallaxWorldRenderer {
  constructor(scene, spec, quality = 'medium') {
    this.scene = scene;
    this.spec = spec;
    this.world = spec.world;
    this.quality = quality;

    this.clouds = [];
    this.platformViews = new Map();
    this.wallViews = new Map();
    this.switchViews = new Map();
    this.collectibleViews = new Map();
    this.checkpointViews = new Map();
    this.obstacleViews = new Map();
    this.projectileSprites = [];
    this.bossView = null;
    this.goalView = null;

    this.buildLayers();
  }

  buildLayers() {
    const s = this.scene;

    // Layer 0: Illustrated sky backdrop
    const bg = s.add
      .image(GAME_WIDTH / 2, GAME_HEIGHT / 2, this.world.bgKey)
      .setScrollFactor(0)
      .setDepth(-40);
    const scale = Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height) * 1.05;
    bg.setScale(scale);
    this.bg = bg;

    // Layer 1: Soft cartoon atmosphere tint + animated clouds
    s.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x090518, 0.14)
      .setScrollFactor(0)
      .setDepth(-35);

    const cloudCount = this.quality === 'low' ? 3 : 6;
    for (let i = 0; i < cloudCount; i++) {
      const cx = (i * 260) % (GAME_WIDTH + 200);
      const cy = 75 + (i % 3) * 55;
      const cloud = s.add.container(cx, cy).setScrollFactor(0.18).setDepth(-28);
      const c1 = s.add.ellipse(0, 0, 96, 36, 0xffffff, 0.35);
      const c2 = s.add.circle(-24, -10, 22, 0xffffff, 0.35);
      const c3 = s.add.circle(20, -8, 18, 0xffffff, 0.35);
      cloud.add([c1, c2, c3]);
      cloud.speed = 12 + (i % 3) * 6;
      this.clouds.push(cloud);
    }

    // Layer 2: Animated thematic river at bottom (Chocolate, Lava, Mystic Water, Ice, Space Nebula)
    this.river = s.add
      .rectangle(this.spec.worldWidth / 2, GAME_HEIGHT - 16, this.spec.worldWidth, 42, this.world.riverColor, 0.88)
      .setDepth(-8);
    this.riverFoam = s.add
      .rectangle(this.spec.worldWidth / 2, GAME_HEIGHT - 34, this.spec.worldWidth, 8, 0xffffff, 0.3)
      .setDepth(-7);

    // Layer 3: Platforms, Walls, Switches, Collectibles, Checkpoints, Obstacles, Goal, Boss
    for (const p of this.spec.platforms) {
      this.createPlatformView(p);
    }
    for (const w of this.spec.walls) {
      this.createWallView(w);
    }
    for (const sw of this.spec.switches) {
      this.createSwitchView(sw);
    }
    for (const c of this.spec.collectibles) {
      this.createCollectibleView(c);
    }
    for (const cp of this.spec.checkpoints) {
      this.createCheckpointView(cp);
    }
    for (const obs of this.spec.obstacles) {
      this.createObstacleView(obs);
    }
    if (this.spec.boss) {
      this.createBossView(this.spec.boss);
    }
    this.createGoalView(this.spec.goal);
  }

  createPlatformView(p) {
    if (this.platformViews.has(p.id)) return;
    const s = this.scene;
    const container = s.add.container(p.x, p.y).setDepth(5);

    const fill =
      p.kind === 'jelly'
        ? 0xf43f5e
        : p.kind === 'ghost'
        ? 0x3b82f6
        : p.ice
        ? 0x7dd3fc
        : this.world.groundColor;
    const stroke = p.kind === 'jelly' ? 0x9f1239 : 0x0f172a;

    const body = s.add
      .rectangle(0, 0, p.w, p.h, fill, p.kind === 'ghost' ? 0.25 : 1)
      .setStrokeStyle(3, stroke);
    const trim = s.add.rectangle(0, -p.h / 2 + 6, p.w - 6, 9, this.world.trimColor, 0.9);
    container.add([body, trim]);

    if (p.kind === 'jelly') {
      const bounceTag = s.add
        .text(0, 0, 'JELLY BOUNCE!', { fontFamily: 'Fredoka', fontSize: '12px', color: '#fff' })
        .setOrigin(0.5);
      container.add(bounceTag);
    } else if (p.kind === 'ghost') {
      const ghostTag = s.add
        .text(0, -24, '👻 SCARED TO SOLIDIFY', {
          fontFamily: 'Nunito',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#bfdbfe',
          backgroundColor: '#09061aaa',
          padding: { x: 5, y: 2 }
        })
        .setOrigin(0.5);
      container.add(ghostTag);
    }

    this.platformViews.set(p.id, { container, body, spec: p });
  }

  createWallView(w) {
    const s = this.scene;
    const container = s.add.container(w.x, w.y).setDepth(8);
    const block = s.add.rectangle(0, 0, w.w, w.h, 0x991b1b).setStrokeStyle(3, 0xef4444);
    const crack = s.add.line(0, 0, -10, -25, 10, 25, 0xfca5a5, 0.9).setLineWidth(3);
    const tag = s.add
      .text(0, -w.h / 2 - 14, '😠 ANGRY SMASH', {
        fontFamily: 'Nunito',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fecaca',
        backgroundColor: '#09061acc',
        padding: { x: 5, y: 2 }
      })
      .setOrigin(0.5);
    container.add([block, crack, tag]);
    this.wallViews.set(w.id, container);
  }

  createSwitchView(sw) {
    const s = this.scene;
    const emo = EMOTIONS_2D[sw.requiredEmotion];
    const container = s.add.container(sw.x, sw.y).setDepth(9);
    const ring = s.add.circle(0, 0, 22, emo.colorInt, 0.25).setStrokeStyle(3, emo.colorInt);
    const core = s.add.star(0, 0, 6, 8, 16, emo.colorInt);
    const lbl = s.add
      .text(0, -34, `${sw.label} (${emo.label})`, {
        fontFamily: 'Nunito',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#09061acc',
        padding: { x: 6, y: 2 }
      })
      .setOrigin(0.5);
    container.add([ring, core, lbl]);
    this.switchViews.set(sw.id, { container, ring, core, lbl, sw });
  }

  createCollectibleView(c) {
    const s = this.scene;
    let shape;
    if (c.kind === 'star') {
      shape = s.add.star(c.x, c.y, 5, 7, 15, 0xfacc15).setStrokeStyle(2, 0xffffff);
    } else if (c.kind === 'heart') {
      shape = s.add.circle(c.x, c.y, 12, 0xfb7185).setStrokeStyle(2, 0xffffff);
    } else {
      shape = s.add
        .polygon(c.x, c.y, [0, -13, 10, 0, 0, 13, -10, 0], 0x38bdf8)
        .setStrokeStyle(2, 0xe0f2fe);
    }
    shape.setDepth(14);
    shape.baseY = c.y;
    shape.phase = Math.random() * 6.28;
    this.collectibleViews.set(c.id, shape);
  }

  createCheckpointView(cp) {
    const s = this.scene;
    const container = s.add.container(cp.x, cp.y).setDepth(7);
    const pole = s.add.rectangle(0, 0, 7, 64, 0xe2e8f0).setStrokeStyle(1.5, 0x0f172a);
    const flag = s.add.triangle(16, -20, -12, -10, 16, 0, -12, 10, 0xf43f5e);
    container.add([pole, flag]);
    this.checkpointViews.set(cp.id, { container, flag });
  }

  createObstacleView(obs) {
    const s = this.scene;
    const color = obs.kind === 'fire' ? 0xff4500 : obs.kind === 'ghost_enemy' ? 0xc084fc : 0xf43f5e;
    const sprite = s.add.circle(obs.x, obs.y, 17, color).setStrokeStyle(3, 0xffffff).setDepth(16);
    this.obstacleViews.set(obs.id, sprite);
  }

  createBossView(boss) {
    const s = this.scene;
    const container = s.add.container(boss.x, boss.y).setDepth(22);
    const emo = EMOTIONS_2D[boss.targetEmotion] || EMOTIONS_2D.angry;
    const shield = s.add.circle(0, 0, 56, emo.colorInt, 0.24).setStrokeStyle(4, emo.colorInt);
    const body = s.add.circle(0, 0, 38, 0x7c3aed).setStrokeStyle(4, 0x0f172a);
    const eyeL = s.add.circle(-13, -8, 8, 0xffffff);
    const eyeR = s.add.circle(13, -8, 8, 0xffffff);
    const pupilL = s.add.circle(-13, -8, 4, 0x0f172a);
    const pupilR = s.add.circle(13, -8, 4, 0x0f172a);
    const tag = s.add
      .text(0, -78, `${boss.name}: ${emo.label}`, {
        fontFamily: 'Fredoka',
        fontSize: '14px',
        color: '#fde047',
        backgroundColor: '#09061add',
        padding: { x: 8, y: 3 }
      })
      .setOrigin(0.5);
    container.add([shield, body, eyeL, eyeR, pupilL, pupilR, tag]);
    this.bossView = { container, shield, body, tag };
  }

  createGoalView(goal) {
    const s = this.scene;
    const container = s.add.container(goal.x, goal.y).setDepth(12);
    const ring = s.add.circle(0, 0, 32, 0x38bdf8, 0.28).setStrokeStyle(4, 0xfde047);
    const core = s.add.star(0, 0, 6, 12, 24, 0xfacc15).setStrokeStyle(2, 0xffffff);
    const lbl = s.add
      .text(0, -48, 'FINISH PORTAL', {
        fontFamily: 'Fredoka',
        fontSize: '13px',
        color: '#fde047',
        backgroundColor: '#09061acc',
        padding: { x: 6, y: 2 }
      })
      .setOrigin(0.5);
    container.add([ring, core, lbl]);
    container.setVisible(goal.active);
    this.goalView = { container, core };
  }

  spawnBurst(x, y, colorInt, count = 8) {
    const budget = this.quality === 'low' ? Math.min(4, count) : count;
    for (let i = 0; i < budget; i++) {
      const ang = (Math.PI * 2 * i) / budget;
      const p = this.scene.add.circle(x, y, 5, colorInt, 0.95).setDepth(35);
      this.scene.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * 46,
        y: y + Math.sin(ang) * 46,
        alpha: 0,
        scale: 0.2,
        duration: 360,
        onComplete: () => p.destroy()
      });
    }
  }

  syncSnapshot(snapshot, time, dt) {
    // Animate clouds
    for (const cl of this.clouds) {
      cl.x += cl.speed * (dt / 1000);
      if (cl.x > GAME_WIDTH + 140) cl.x = -120;
    }

    // River shimmer
    this.riverFoam.alpha = 0.2 + Math.sin(time * 0.004) * 0.12;

    // Ghost platforms & dynamic bridges
    const curEmotion = snapshot.monster.emotion;
    for (const [id, entry] of this.platformViews.entries()) {
      if (entry.spec.kind === 'ghost') {
        entry.body.setAlpha(curEmotion === 'scared' ? 0.92 : 0.2);
      }
    }

    // Moving platforms
    for (const mp of snapshot.movingPlatforms || []) {
      const view = this.platformViews.get(mp.id);
      if (view) view.container.setPosition(mp.x, mp.y);
    }

    // Switches (also spawn dynamic bridge platforms when activated!)
    for (const swId of snapshot.switchesActivated || []) {
      const swView = this.switchViews.get(swId);
      if (swView && !swView.activatedVisual) {
        swView.activatedVisual = true;
        swView.core.setFillStyle(0x4ade80);
        swView.ring.setStrokeStyle(3, 0x4ade80);
        swView.lbl.setText('ACTIVATED!');
        if (swView.sw.spawnPlatform) {
          this.createPlatformView(swView.sw.spawnPlatform);
        }
      }
      if (swView) swView.core.rotation += dt * 0.004;
    }

    // Broken walls
    for (const wId of snapshot.wallsBroken || []) {
      const wView = this.wallViews.get(wId);
      if (wView && wView.visible) {
        wView.setVisible(false);
        this.spawnBurst(wView.x, wView.y, 0xef4444, 10);
      }
    }

    // Collectibles
    const pickedSet = new Set(snapshot.collectiblesPicked || []);
    for (const [id, view] of this.collectibleViews.entries()) {
      if (pickedSet.has(id)) {
        if (view.visible) view.setVisible(false);
      } else {
        view.y = view.baseY + Math.sin(time * 0.004 + view.phase) * 5;
      }
    }

    // Checkpoints
    for (const cpId of snapshot.checkpointsActivated || []) {
      const cp = this.checkpointViews.get(cpId);
      if (cp) cp.flag.setFillStyle(0x4ade80);
    }

    // Obstacles
    for (const obs of snapshot.obstacles || []) {
      const oView = this.obstacleViews.get(obs.id);
      if (oView) {
        oView.setPosition(obs.x, obs.y);
        oView.rotation += dt * 0.005;
      }
    }

    // Boss & Projectiles
    if (this.bossView && snapshot.boss) {
      const b = snapshot.boss;
      this.bossView.container.setVisible(!b.defeated);
      if (!b.defeated) {
        this.bossView.container.setPosition(b.x, b.y);
        const emo = EMOTIONS_2D[b.targetEmotion] || EMOTIONS_2D.angry;
        this.bossView.shield.setVisible(!b.stunned);
        this.bossView.shield.setStrokeStyle(4, emo.colorInt);
        this.bossView.tag.setText(
          b.stunned ? `${b.name}: STUNNED! STOMP!` : `${b.name}: Match ${emo.label}!`
        );
      }
    }

    // Boss projectiles
    for (const sp of this.projectileSprites) sp.destroy();
    this.projectileSprites = [];
    for (const pr of snapshot.bossProjectiles || []) {
      const orb = this.scene.add
        .circle(pr.x, pr.y, 10, 0xff4d6d)
        .setStrokeStyle(2, 0xffffff)
        .setDepth(24);
      this.projectileSprites.push(orb);
    }

    // Goal Portal
    if (this.goalView) {
      this.goalView.container.setVisible(Boolean(snapshot.goalActive));
      this.goalView.core.rotation += dt * 0.003;
    }
  }
}
