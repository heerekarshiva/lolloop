import socketMultiplayer from './SocketMultiplayer.js';

/**
 * Shared-monster synchronisation for 2 real players (one monster, two controllers).
 *
 *  - Player 2 = Body Master  -> HOSTS the simulation (movement, jumps, abilities, damage, pickups)
 *                               and streams the monster state ~20×/s.
 *  - Player 1 = Emotion Master -> sends emotion changes, renders the host's monster state.
 *
 * Both screens therefore show the same monster, position, emotion, health, crystals and progress.
 * Reliable events (pause / restart / next level / victory / defeat / leave) go through sendEvent().
 */
export default class OnlineSync {
  constructor(scene, handlers = {}) {
    this.scene = scene;
    this.handlers = handlers;
    this.target = null;
    this.sendAcc = 0;
    this.lastLocalEmotionAt = 0;
    this.partnerOnline = true;
    this.waitingBanner = null;
    this.destroyed = false;

    this.unsub = socketMultiplayer.on((ev, payload) => this.onNet(ev, payload));
    scene.events.once('shutdown', () => this.destroy());
    scene.events.once('destroy', () => this.destroy());

    if (this.isGuest) {
      // Guest never simulates the body: position is driven by the host.
      scene.player.body.setAllowGravity(false);
      scene.player.body.setVelocity(0, 0);
    }
    if (this.isHost) {
      scene.emotionManager.remoteOnly = true; // emotions come from Player 1 only
    }
  }

  get role() {
    return socketMultiplayer.role;
  }
  get isHost() {
    return this.role === 'p2';
  }
  get isGuest() {
    return this.role === 'p1';
  }

  sendEvent(type, data) {
    socketMultiplayer.sendEvent(type, data);
  }

  noteLocalEmotion(emoId) {
    this.lastLocalEmotionAt = Date.now();
    socketMultiplayer.sendEmotion(emoId);
  }

  onNet(ev, payload) {
    const s = this.scene;
    if (this.destroyed || !s.sys || !s.sys.isActive()) return;

    if (ev === 'p1_emotion' && this.isHost && payload?.emotion) {
      s.emotionManager.applyRemote(payload.emotion);
    } else if (ev === 'state_sync' && this.isGuest && payload?.state) {
      this.target = payload.state;
    } else if (ev === 'net_event') {
      this.handlers.onEvent?.(payload?.type, payload?.data || {}, payload?.from);
    } else if (ev === 'partner_disconnected') {
      this.partnerOnline = false;
      this.handlers.onPartnerLeft?.(payload);
    } else if (ev === 'room_update') {
      const m = payload || {};
      const both = m.p1Connected && m.p2Connected;
      if (both && !this.partnerOnline) {
        this.partnerOnline = true;
        this.handlers.onPartnerBack?.();
      }
    } else if (ev === 'session_resumed' || ev === 'reconnected') {
      this.partnerOnline = true;
      this.handlers.onPartnerBack?.();
    }
  }

  /** Host: broadcast shared state. Guest: apply it. Call every frame. */
  update(delta, extra = {}) {
    const s = this.scene;
    const p = s.player;
    if (!p || !p.body) return;

    if (this.isHost) {
      this.sendAcc += delta;
      if (this.sendAcc >= 50) {
        this.sendAcc = 0;
        socketMultiplayer.sendStateSync({
          x: p.x,
          y: p.y,
          vx: p.body.velocity.x,
          vy: p.body.velocity.y,
          facing: p.facing,
          hp: p.health,
          emo: s.emotionManager.getEmotion(),
          ...extra
        });
      }
    } else if (this.isGuest && this.target) {
      const t = this.target;
      const dx = t.x - p.x;
      const dy = t.y - p.y;
      if (Math.abs(dx) > 260 || Math.abs(dy) > 260) {
        p.setPosition(t.x, t.y);
      } else {
        const k = Math.min(1, delta / 70);
        p.setPosition(p.x + dx * k, p.y + dy * k);
      }
      p.body.setVelocity(0, 0);
      if (t.facing) p.setFacing(t.facing);
      if (typeof t.hp === 'number' && t.hp !== p.health) {
        p.health = t.hp;
        s.hud?.updateHealth(t.hp);
      }
      // adopt host's emotion unless we changed it ourselves a moment ago
      if (t.emo && t.emo !== s.emotionManager.getEmotion() && Date.now() - this.lastLocalEmotionAt > 600) {
        s.emotionManager.applyRemote(t.emo);
      }
      this.handlers.onGuestState?.(t);
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.unsub) this.unsub();
  }
}
