import {
  CHARACTERS_2D,
  EMOTIONS_2D,
  EMOTION_IDS,
  GAME_HEIGHT,
  WORLDS_2D,
  build2DLevelSpec
} from '../../src/config/worldCatalog.js';

/**
 * Authoritative 2D game simulation shared by:
 * - Node.js Socket.IO server (authoritative online room state)
 * - Client Local Co-op ("Play With Friend")
 */
export default class AuthoritativeGameEngine {
  constructor({ characterId = 'bloby', skinId = 'default', worldId = 'candy_kingdom', levelNum = 1 } = {}) {
    this.characterId = CHARACTERS_2D[characterId] ? characterId : 'bloby';
    this.skinId = skinId;
    this.worldId = worldId;
    this.levelNum = levelNum;

    this.eventsQueue = [];
    this.lastP1Seq = -1;
    this.lastP2Seq = -1;

    this.loadLevel(this.worldId, this.levelNum);
  }

  loadLevel(worldId, levelNum) {
    this.worldId = worldId;
    this.levelNum = levelNum;
    this.spec = build2DLevelSpec(worldId, levelNum);
    const charCfg = CHARACTERS_2D[this.characterId] || CHARACTERS_2D.bloby;

    this.monster = {
      x: 150,
      y: 495,
      vx: 0,
      vy: 0,
      halfW: 22,
      halfH: 26,
      baseHalfH: 26,
      facing: 1,
      grounded: false,
      crouching: false,
      dashingUntil: 0,
      invulnUntil: 0,
      emotion: 'happy',
      anim: 'idle',
      hearts: 3,
      maxHearts: 3,
      characterId: this.characterId,
      skinId: this.skinId,
      gravity: charCfg.gravity
    };

    this.p1Score = 0;
    this.p2Score = 0;
    this.combos = 0;
    this.elapsed = 0;
    this.paused = false;
    this.status = 'playing'; // 'playing' | 'victory' | 'gameover'
    this.respawnPoint = { x: 150, y: 490 };

    this.p2Input = {
      left: false,
      right: false,
      jump: false,
      crouch: false,
      interact: false
    };
    this.prevJump = false;
    this.prevInteract = false;
    this.coyoteTime = 0;
    this.lastEmotionAt = 0;
    this.bossProjectiles = [];
    this.bossAttackTimer = 2.0;
  }

  setCharacter(characterId, skinId = 'default') {
    if (!CHARACTERS_2D[characterId]) return;
    this.characterId = characterId;
    this.skinId = skinId;
    if (this.monster) {
      this.monster.characterId = characterId;
      this.monster.skinId = skinId;
    }
  }

  pushEvent(type, payload = {}) {
    this.eventsQueue.push({ type, ...payload });
  }

  consumeEvents() {
    if (this.eventsQueue.length === 0) return [];
    const copy = this.eventsQueue;
    this.eventsQueue = [];
    return copy;
  }

  setEmotion(emotionId, seq = null) {
    if (!EMOTIONS_2D[emotionId] || this.status !== 'playing' || this.paused) return false;
    if (seq !== null && seq <= this.lastP1Seq) return false;
    if (seq !== null) this.lastP1Seq = seq;

    if (this.monster.emotion === emotionId) return false;
    const now = Date.now();
    if (now - this.lastEmotionAt < 80) return false;
    this.lastEmotionAt = now;

    this.monster.emotion = emotionId;
    this.pushEvent('emotion_changed', { emotion: emotionId });
    return true;
  }

  setP2Input(input, seq = null) {
    if (seq !== null && seq <= this.lastP2Seq) return;
    if (seq !== null) this.lastP2Seq = seq;
    this.p2Input.left = Boolean(input.left);
    this.p2Input.right = Boolean(input.right);
    this.p2Input.jump = Boolean(input.jump);
    this.p2Input.crouch = Boolean(input.crouch);
    this.p2Input.interact = Boolean(input.interact);
  }

  step(dt) {
    if (this.paused || this.status !== 'playing') return;
    this.elapsed += dt;

    const m = this.monster;
    const charCfg = CHARACTERS_2D[this.characterId] || CHARACTERS_2D.bloby;
    const emoCfg = EMOTIONS_2D[m.emotion] || EMOTIONS_2D.happy;
    const now = Date.now();

    // Update dynamic moving platforms
    for (const p of this.spec.platforms) {
      if (p.kind === 'moving') {
        const oldX = p.x;
        p.x = p.originX + Math.sin(this.elapsed * (p.speed || 1.4)) * (p.rangeX || 65);
        p.dx = p.x - oldX;
      } else {
        p.dx = 0;
      }
    }

    // Update monster hitbox height (SAD shrinks so monster squeezes through narrow tunnels, or P2 Crouch!)
    m.crouching = this.p2Input.crouch;
    const sizeScale = emoCfg.sizeScale * (m.crouching ? 0.65 : 1);
    m.halfH = Math.round(m.baseHalfH * sizeScale);
    m.halfW = Math.round(22 * (m.emotion === 'sad' ? 0.78 : 1));

    // Horizontal velocity
    const dir = (this.p2Input.right ? 1 : 0) - (this.p2Input.left ? 1 : 0);
    if (dir !== 0) m.facing = dir;

    const dashing = now < m.dashingUntil;
    if (!dashing) {
      const crouchFactor = m.crouching ? 0.58 : 1;
      const targetVx = dir * charCfg.baseSpeed * emoCfg.speedScale * crouchFactor;
      const onIce = this.isStandingOnIce();
      const accel = onIce ? 4.2 : m.grounded ? 18 : 12;
      m.vx += (targetVx - m.vx) * Math.min(1, dt * accel);
    }

    // Coyote time & Jump
    if (m.grounded) {
      this.coyoteTime = 0.11;
    } else {
      this.coyoteTime = Math.max(0, this.coyoteTime - dt);
    }

    const jumpJustPressed = this.p2Input.jump && !this.prevJump;
    this.prevJump = this.p2Input.jump;

    if (jumpJustPressed && this.coyoteTime > 0) {
      m.vy = charCfg.jumpVel * emoCfg.jumpScale;
      m.grounded = false;
      this.coyoteTime = 0;
      this.pushEvent('jump', { emotion: m.emotion });

      if (m.emotion === 'happy') {
        this.p1Score += 25;
        this.p2Score += 25;
        this.combos += 1;
        this.pushEvent('combo', { label: 'Happy Super Bounce!' });
      }
    }

    // Interact / Special Action (P2 Interact triggers ground slam when Angry, Dash when Excited, or activates chests/switches!)
    const interactJustPressed = this.p2Input.interact && !this.prevInteract;
    this.prevInteract = this.p2Input.interact;
    if (interactJustPressed) {
      this.handleInteract();
    }

    // Gravity
    const grav = charCfg.gravity * emoCfg.gravityScale * (this.spec.gravityScale || 1);
    m.vy = Math.min(980, m.vy + grav * dt);

    // Move X & resolve walls
    m.x += m.vx * dt;
    m.x = Math.max(30, Math.min(this.spec.worldWidth - 30, m.x));

    for (const w of this.spec.walls) {
      if (w.broken) continue;
      if (m.emotion === 'angry' && Math.abs(m.x - w.x) < w.w * 0.5 + m.halfW + 18 && Math.abs(m.y - w.y) < w.h * 0.5 + m.halfH) {
        this.breakWall(w, true);
        continue;
      }
      const ox = m.halfW + w.w * 0.5 - Math.abs(m.x - w.x);
      const oy = m.halfH + w.h * 0.5 - Math.abs(m.y - w.y);
      if (ox > 0 && oy > 4) {
        if (m.x < w.x) m.x -= ox;
        else m.x += ox;
        m.vx = 0;
      }
    }

    // Move Y & resolve platforms (including narrow tunnel ceilings & ghost platforms)
    const prevBottom = m.y + m.halfH;
    const prevTop = m.y - m.halfH;
    m.y += m.vy * dt;
    const wasGrounded = m.grounded;
    m.grounded = false;
    let standingPlat = null;

    for (const p of this.spec.platforms) {
      if (p.kind === 'ghost' && m.emotion !== 'scared') continue;

      const overlapX = Math.abs(m.x - p.x) < m.halfW + p.w * 0.5 - 3;
      if (!overlapX) continue;

      const top = p.y - p.h * 0.5;
      const bottom = p.y + p.h * 0.5;

      // Landing from above
      if (m.vy >= 0 && prevBottom <= top + 14 && m.y + m.halfH >= top) {
        m.y = top - m.halfH;
        if (p.kind === 'jelly') {
          const happyBoost = m.emotion === 'happy' ? 1.25 : 1.0;
          m.vy = -640 * happyBoost;
          m.grounded = false;
          this.pushEvent('bounce', { x: m.x, y: top });
        } else if (charCfg.bounceFactor > 0.2 && m.vy > 360 && !m.crouching) {
          m.vy = -m.vy * charCfg.bounceFactor;
          m.grounded = false;
        } else {
          m.vy = 0;
          m.grounded = true;
          standingPlat = p;
        }
      } else if (m.vy < 0 && prevTop >= bottom - 12 && m.y - m.halfH <= bottom) {
        // Head bonk under ceiling!
        m.y = bottom + m.halfH;
        m.vy = 20;
      }
    }

    // Carry on moving platform
    if (standingPlat && standingPlat.dx) {
      m.x += standingPlat.dx;
    }

    if (!wasGrounded && m.grounded) {
      this.pushEvent('land', { x: m.x, y: m.y + m.halfH });
    }

    // Switches (SAD pressure platforms & EXCITED rotating gears)
    for (const sw of this.spec.switches) {
      if (sw.activated) continue;
      if (Math.hypot(m.x - sw.x, m.y - sw.y) < 52 && m.emotion === sw.requiredEmotion) {
        sw.activated = true;
        if (sw.spawnPlatform) {
          this.spec.platforms.push({ ...sw.spawnPlatform });
        }
        this.p1Score += 100;
        this.p2Score += 40;
        this.pushEvent('switch_activated', { id: sw.id, label: sw.label, x: sw.x, y: sw.y });
      }
    }

    // Collectibles
    for (const c of this.spec.collectibles) {
      if (c.collected) continue;
      if (Math.hypot(m.x - c.x, m.y - c.y) < 38) {
        c.collected = true;
        if (c.kind === 'heart') {
          m.hearts = Math.min(m.maxHearts, m.hearts + 1);
        } else {
          const pts = c.kind === 'star' ? 150 : 35;
          this.p2Score += pts;
          this.p1Score += 15;
        }
        this.pushEvent('collectible', { id: c.id, kind: c.kind, x: c.x, y: c.y });
      }
    }

    // Checkpoints
    for (const cp of this.spec.checkpoints) {
      if (cp.activated) continue;
      if (Math.hypot(m.x - cp.x, m.y - cp.y) < 48) {
        cp.activated = true;
        this.respawnPoint = { x: cp.x, y: cp.y - 30 };
        this.p1Score += 30;
        this.p2Score += 30;
        this.pushEvent('checkpoint', { id: cp.id, x: cp.x, y: cp.y });
      }
    }

    // Obstacles
    for (const obs of this.spec.obstacles) {
      if (obs.rangeX) {
        obs.x = obs.originX + Math.sin(this.elapsed * 2.3) * obs.rangeX;
      }
      if (Math.hypot(m.x - obs.x, m.y - obs.y) < 34) {
        if (m.emotion === 'scared' && Math.abs(m.vx) > 220) {
          // Scared speed escape!
          continue;
        }
        this.hurtMonster(obs.x < m.x ? 220 : -220);
      }
    }

    // Boss Battle
    if (this.spec.boss && !this.spec.boss.defeated) {
      this.stepBoss(dt);
    }

    // Goal Portal Completion
    if (this.spec.goal.active && Math.hypot(m.x - this.spec.goal.x, m.y - this.spec.goal.y) < 54) {
      this.status = 'victory';
      this.pushEvent('level_complete', {
        worldId: this.worldId,
        levelNum: this.levelNum,
        p1Score: this.p1Score,
        p2Score: this.p2Score
      });
    }

    // Pit fall
    if (m.y > GAME_HEIGHT + 80) {
      this.hurtMonster(0, true);
    }

    // Animation state string
    if (m.crouching) m.anim = 'crouch';
    else if (!m.grounded) m.anim = m.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(m.vx) > 35) m.anim = 'run';
    else m.anim = 'idle';
  }

  isStandingOnIce() {
    const m = this.monster;
    if (!m.grounded) return false;
    for (const p of this.spec.platforms) {
      if (!p.ice) continue;
      if (Math.abs(m.x - p.x) < p.w * 0.5 && Math.abs(m.y + m.halfH - (p.y - p.h * 0.5)) < 8) {
        return true;
      }
    }
    return false;
  }

  handleInteract() {
    const m = this.monster;
    const now = Date.now();

    if (m.emotion === 'excited') {
      // Excited dash!
      m.dashingUntil = now + 220;
      m.vx = m.facing * 590;
      m.vy = -120;
      this.p1Score += 20;
      this.p2Score += 20;
      this.pushEvent('dash', { x: m.x, y: m.y });
    } else if (m.emotion === 'angry') {
      // Angry ground smash!
      m.vy = 420;
      this.p1Score += 20;
      this.p2Score += 20;
      this.pushEvent('smash', { x: m.x, y: m.y });
      for (const w of this.spec.walls) {
        if (!w.broken && Math.hypot(m.x - w.x, m.y - w.y) < 115) {
          this.breakWall(w, false);
        }
      }
      if (this.spec.boss && !this.spec.boss.defeated) {
        if (Math.hypot(m.x - this.spec.boss.x, m.y - this.spec.boss.y) < 130) {
          this.damageBoss(true);
        }
      }
    } else {
      this.pushEvent('interact', { x: m.x, y: m.y, emotion: m.emotion });
    }
  }

  breakWall(w, byEmotion) {
    w.broken = true;
    this.p1Score += byEmotion ? 65 : 40;
    this.p2Score += 45;
    this.pushEvent('wall_broken', { id: w.id, x: w.x, y: w.y });
  }

  stepBoss(dt) {
    const boss = this.spec.boss;
    const m = this.monster;
    const now = Date.now();
    const dist = Math.hypot(m.x - boss.x, m.y - boss.y);

    if (dist < 480 && now >= boss.stunUntil && m.emotion === boss.targetEmotion) {
      boss.stunUntil = now + 4800;
      this.p1Score += 80;
      this.pushEvent('boss_stunned', { emotion: boss.targetEmotion });
    }

    const stunned = now < boss.stunUntil;
    if (!stunned) {
      boss.x = boss.originX + Math.sin(this.elapsed * 1.6) * 140;
      this.bossAttackTimer -= dt;
      if (this.bossAttackTimer <= 0 && dist < 560) {
        this.bossAttackTimer = 2.1;
        const ang = Math.atan2(m.y - boss.y, m.x - boss.x);
        this.bossProjectiles.push({
          x: boss.x,
          y: boss.y,
          vx: Math.cos(ang) * 260,
          vy: Math.sin(ang) * 260,
          life: 3.0
        });
        this.pushEvent('boss_attack', { x: boss.x, y: boss.y });
      }
    }

    // Stomp on boss
    if (m.vy > 20 && m.y < boss.y - 12 && dist < 66) {
      const hit = this.damageBoss(false);
      m.vy = hit ? -480 : -360;
    }

    // Update projectiles
    for (let i = this.bossProjectiles.length - 1; i >= 0; i--) {
      const pr = this.bossProjectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (Math.hypot(m.x - pr.x, m.y - pr.y) < 30 && m.emotion !== 'scared') {
        this.hurtMonster(pr.vx >= 0 ? 180 : -180);
        pr.life = 0;
      }
      if (pr.life <= 0) this.bossProjectiles.splice(i, 1);
    }
  }

  damageBoss(fromAttack) {
    const boss = this.spec.boss;
    const now = Date.now();
    const stunned = now < boss.stunUntil;
    if (!stunned && !fromAttack) return false;

    boss.hp = Math.max(0, boss.hp - (stunned ? 2 : 1));
    this.p2Score += 110;
    this.pushEvent('boss_hit', { hp: boss.hp, maxHp: boss.maxHp, x: boss.x, y: boss.y });

    if (boss.hp <= 0) {
      boss.defeated = true;
      this.spec.goal.active = true;
      this.p1Score += 200;
      this.p2Score += 200;
      this.bossProjectiles = [];
      this.pushEvent('boss_defeated', { name: boss.name });
    } else {
      boss.stunUntil = 0;
      const idx = (EMOTION_IDS.indexOf(boss.targetEmotion) + 1) % EMOTION_IDS.length;
      boss.targetEmotion = EMOTION_IDS[idx];
    }
    return true;
  }

  hurtMonster(knockX = 0, fromPit = false) {
    const m = this.monster;
    const now = Date.now();
    if (!fromPit && now < m.invulnUntil) return;
    m.invulnUntil = now + 1300;
    m.hearts = Math.max(0, m.hearts - 1);
    this.pushEvent('hurt', { hearts: m.hearts });

    if (m.hearts <= 0) {
      this.status = 'gameover';
      this.pushEvent('game_over', { p1Score: this.p1Score, p2Score: this.p2Score });
      return;
    }

    if (fromPit) {
      m.x = this.respawnPoint.x;
      m.y = this.respawnPoint.y;
      m.vx = 0;
      m.vy = 0;
    } else {
      m.vx = knockX;
      m.vy = -320;
    }
  }

  getSnapshot() {
    return {
      worldId: this.worldId,
      levelNum: this.levelNum,
      status: this.status,
      paused: this.paused,
      monster: { ...this.monster },
      p1Score: this.p1Score,
      p2Score: this.p2Score,
      teamScore: this.p1Score + this.p2Score,
      combos: this.combos,
      wallsBroken: this.spec.walls.filter((w) => w.broken).map((w) => w.id),
      switchesActivated: this.spec.switches.filter((s) => s.activated).map((s) => s.id),
      collectiblesPicked: this.spec.collectibles.filter((c) => c.collected).map((c) => c.id),
      checkpointsActivated: this.spec.checkpoints.filter((cp) => cp.activated).map((cp) => cp.id),
      obstacles: this.spec.obstacles.map((o) => ({ id: o.id, x: o.x, y: o.y })),
      movingPlatforms: this.spec.platforms
        .filter((p) => p.kind === 'moving')
        .map((p) => ({ id: p.id, x: p.x, y: p.y })),
      boss: this.spec.boss ? { ...this.spec.boss, stunned: Date.now() < this.spec.boss.stunUntil } : null,
      bossProjectiles: this.bossProjectiles.map((p) => ({ x: p.x, y: p.y })),
      goalActive: this.spec.goal.active,
      worldName: WORLDS_2D.find((w) => w.id === this.worldId)?.name || 'Candy Kingdom',
      events: this.consumeEvents()
    };
  }
}
