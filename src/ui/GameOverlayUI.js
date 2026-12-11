import {
  ACCESSORIES,
  ACHIEVEMENTS_3D,
  CHARACTERS_3D,
  EMOTIONS_3D,
  EMOTION_LIST,
  WORLDS_3D
} from '../config/worlds3D.js';
import audioManager from '../systems/AudioManager.js';
import multiplayerManager from '../systems/MultiplayerManager.js';
import progressManager from '../systems/ProgressManager.js';

/**
 * Responsive HTML5/CSS3 Overlay UI for 3D Gameplay:
 * - Side Emotion Buttons Dock (Left side)
 * - Mobile Virtual Joystick & Multi-Touch Action Pad (Right side)
 * - Dual-Player HUD (P1 Score, P2 Score, Shared Mission, Hearts, Boss Bar)
 * - Main Menu, Character + Customizer, Worlds Map, Online Room Lobby, Settings, Victory & Game Over
 */
export default class GameOverlayUI {
  constructor(rootEl, callbacks) {
    this.root = rootEl;
    this.cb = callbacks;
    this.hudEls = {};
    this.sideButtons = {};
    this.applyButtonScale();
  }

  applyButtonScale() {
    const scale = progressManager.getSettings().buttonScale || 1;
    document.documentElement.style.setProperty('--btn-scale', String(scale));
  }

  shouldShowTouchControls() {
    const mode = progressManager.getSettings().touchControls;
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 1024;
  }

  // --- MAIN MENU ---
  showMainMenu() {
    const charId = progressManager.getSelectedCharacter();
    const hero = CHARACTERS_3D[charId];
    const save = progressManager.data;

    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel">
          <div class="game-logo">EMOTION MONSTER 3D</div>
          <p style="text-align:center;color:#bae6fd;font-weight:800;margin-top:4px;">
            Two Players • One Monster • Five Magical Worlds • Stop The Emotion Eater!
          </p>

          <div style="display:flex;align-items:center;justify-content:center;gap:14px;margin:14px 0;flex-wrap:wrap;">
            <img src="${hero.portrait}" alt="${hero.name}" style="width:68px;height:68px;object-fit:contain;" />
            <div>
              <div style="font-family:Fredoka;font-size:20px;color:${hero.accentHex}">Active Hero: ${hero.name} (${hero.abilityName})</div>
              <div style="font-size:13px;color:#cbd5e1;">
                Best P1: <b>${save.bestP1Score}</b> • Best P2: <b>${save.bestP2Score}</b> • Best Team: <b>${save.bestTeamScore}</b>
              </div>
            </div>
          </div>

          <div class="grid-cards">
            <div class="card-tile">
              <div style="font-family:Fredoka;font-size:20px;color:#fde047;">🎮 Play Same-Device Co-op</div>
              <div style="font-size:13px;color:#cbd5e1;">P1 controls Emotions on the left side or 1-5; P2 controls Body Movement on the right!</div>
              <button class="btn-pill btn-success" id="btn-play-local">▶ PLAY ADVENTURE</button>
            </div>
            <div class="card-tile">
              <div style="font-family:Fredoka;font-size:20px;color:#38bdf8;">🌐 Online 2-Device Room</div>
              <div style="font-size:13px;color:#cbd5e1;">Create or join a 5-letter Room Code over WebSocket with reconnection support!</div>
              <button class="btn-pill btn-primary" id="btn-online-room">🔗 ONLINE MULTIPLAYER</button>
            </div>
            <div class="card-tile">
              <div style="font-family:Fredoka;font-size:20px;color:#f9a8d4;">👾 Heroes & Customizer</div>
              <div style="font-size:13px;color:#cbd5e1;">Pick Bloby, Grumbo, or Zippy in live 3D and equip crowns, shades, or star halos!</div>
              <button class="btn-pill btn-warn" id="btn-heroes">✨ SELECT HERO</button>
            </div>
          </div>

          <div style="display:flex;justify-content:center;gap:10px;margin-top:16px;flex-wrap:wrap;">
            <button class="btn-pill" id="btn-worlds">🗺 5 Worlds Map</button>
            <button class="btn-pill" id="btn-achievements">🏆 Achievements (${save.achievements.length}/${ACHIEVEMENTS_3D.length})</button>
            <button class="btn-pill" id="btn-settings">⚙ Settings & Mobile</button>
          </div>
        </div>
      </div>
    `;

    this.bindClick('btn-play-local', () => this.showWorldMap());
    this.bindClick('btn-online-room', () => this.showOnlineLobby());
    this.bindClick('btn-heroes', () => this.showCharacterSelect());
    this.bindClick('btn-worlds', () => this.showWorldMap());
    this.bindClick('btn-achievements', () => this.showAchievements());
    this.bindClick('btn-settings', () => this.showSettings(() => this.showMainMenu()));
  }

  // --- CHARACTER SELECTION & CUSTOMIZATION ---
  showCharacterSelect() {
    const selected = progressManager.getSelectedCharacter();
    const acc = progressManager.getAccessory();

    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel">
          <div class="game-logo" style="font-size:34px;">CHOOSE & CUSTOMIZE MONSTER</div>
          <div class="grid-cards">
            ${Object.values(CHARACTERS_3D)
              .map(
                (c) => `
              <div class="card-tile ${c.id === selected ? 'selected' : ''}" data-char="${c.id}" style="cursor:pointer;">
                <img src="${c.portrait}" alt="${c.name}" style="width:92px;height:92px;object-fit:contain;margin:0 auto;" />
                <div style="font-family:Fredoka;font-size:22px;color:${c.accentHex};text-align:center;">${c.name}</div>
                <div style="font-size:12px;color:#fde047;text-align:center;font-weight:800;">⚡ ${c.abilityName}</div>
                <div style="font-size:12px;color:#cbd5e1;text-align:center;">${c.abilityDesc}</div>
                <button class="btn-pill ${c.id === selected ? 'btn-success' : ''}" data-pick="${c.id}">
                  ${c.id === selected ? '✓ SELECTED' : 'SELECT'}
                </button>
              </div>
            `
              )
              .join('')}
          </div>

          <div style="margin-top:16px;text-align:center;">
            <div style="font-family:Fredoka;font-size:17px;color:#bae6fd;margin-bottom:8px;">Accessory Customization</div>
            <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
              ${ACCESSORIES.map(
                (a) => `
                <button class="btn-pill ${a.id === acc ? 'btn-primary' : ''}" data-acc="${a.id}">
                  ${a.icon} ${a.name}
                </button>
              `
              ).join('')}
            </div>
          </div>

          <div style="display:flex;justify-content:center;gap:12px;margin-top:18px;">
            <button class="btn-pill btn-success" id="btn-confirm-hero">✓ DONE</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-pick');
        progressManager.setSelectedCharacter(id);
        audioManager.unlock();
        audioManager.playEmotionVoice(id, 'happy');
        this.cb.onPreviewCharacter?.(id, progressManager.getAccessory());
        this.showCharacterSelect();
      };
    });

    this.root.querySelectorAll('[data-acc]').forEach((btn) => {
      btn.onclick = () => {
        const accId = btn.getAttribute('data-acc');
        progressManager.setAccessory(accId);
        audioManager.playUI('click');
        this.cb.onPreviewCharacter?.(progressManager.getSelectedCharacter(), accId);
        this.showCharacterSelect();
      };
    });

    this.bindClick('btn-confirm-hero', () => this.showMainMenu());
  }

  // --- 5 WORLDS MAP ---
  showWorldMap() {
    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel">
          <div class="game-logo" style="font-size:34px;">SELECT WORLD</div>
          <p style="text-align:center;color:#cbd5e1;font-size:13px;">Recover the 5 Magical Emotion Crystals stolen by The Emotion Eater!</p>
          <div class="grid-cards">
            ${WORLDS_3D.map((w) => {
              const unlocked = progressManager.isWorldUnlocked(w.id);
              const done = progressManager.isWorldCompleted(w.id);
              return `
                <div class="card-tile ${done ? 'selected' : ''}">
                  <img src="${w.backdrop}" alt="${w.name}" style="width:100%;height:94px;object-fit:cover;border-radius:10px;" />
                  <div style="font-family:Fredoka;font-size:17px;color:${done ? '#4ade80' : '#fde047'};">
                    ${done ? '✅ ' : unlocked ? '' : '🔒 '}${w.name}
                  </div>
                  <div style="font-size:12px;color:#cbd5e1;">${w.subtitle}</div>
                  <div style="font-size:12px;color:#f9a8d4;">Boss: ${w.bossName}</div>
                  <button class="btn-pill ${unlocked ? 'btn-primary' : ''}" data-world="${w.id}" ${unlocked ? '' : 'disabled style="opacity:0.45;cursor:not-allowed;"'}>
                    ${unlocked ? (done ? '↻ REPLAY' : '▶ PLAY') : 'LOCKED'}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
          <div style="text-align:center;margin-top:16px;">
            <button class="btn-pill" id="btn-back-main">← Main Menu</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll('[data-world]').forEach((btn) => {
      btn.onclick = () => {
        const wId = btn.getAttribute('data-world');
        if (!progressManager.isWorldUnlocked(wId)) return;
        audioManager.unlock();
        audioManager.playUI('click');
        this.cb.onStartLevel(wId, 'local');
      };
    });
    this.bindClick('btn-back-main', () => this.showMainMenu());
  }

  // --- ONLINE ROOM LOBBY ---
  async showOnlineLobby() {
    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel" style="max-width:640px;">
          <div class="game-logo" style="font-size:32px;">ONLINE 2-DEVICE CO-OP</div>
          <p id="net-status" style="text-align:center;color:#38bdf8;font-weight:800;margin:8px 0;">Connecting...</p>

          <div class="grid-cards">
            <div class="card-tile">
              <div style="font-family:Fredoka;font-size:18px;color:#fde047;">Create Room</div>
              <label style="font-size:13px;">Your Role:
                <select id="sel-role" class="btn-pill" style="width:100%;margin-top:4px;">
                  <option value="p1">Player 1 (Emotions)</option>
                  <option value="p2">Player 2 (Body Movement)</option>
                </select>
              </label>
              <label style="font-size:13px;">Starting World:
                <select id="sel-world" class="btn-pill" style="width:100%;margin-top:4px;">
                  ${WORLDS_3D.map((w) => `<option value="${w.id}">${w.name}</option>`).join('')}
                </select>
              </label>
              <button class="btn-pill btn-success" id="btn-create-room">➕ Create Room Code</button>
            </div>

            <div class="card-tile">
              <div style="font-family:Fredoka;font-size:18px;color:#38bdf8;">Join Room</div>
              <input id="inp-room-code" maxlength="6" placeholder="ENTER 5-LETTER CODE"
                style="padding:10px;border-radius:10px;border:2px solid #38bdf8;background:#0f172a;color:#fff;font-family:Fredoka;font-size:18px;text-align:center;text-transform:uppercase;" />
              <button class="btn-pill btn-primary" id="btn-join-room">🚀 Join Room</button>
              <div id="room-code-banner" style="font-family:Fredoka;font-size:22px;color:#4ade80;text-align:center;margin-top:6px;"></div>
            </div>
          </div>

          <div style="display:flex;justify-content:center;gap:12px;margin-top:16px;">
            <button class="btn-pill btn-warn" id="btn-start-online" style="display:none;">▶ LAUNCH CO-OP GAME</button>
            <button class="btn-pill" id="btn-online-back">← Back</button>
          </div>
        </div>
      </div>
    `;

    await multiplayerManager.connect();
    const statusEl = document.getElementById('net-status');
    const codeBanner = document.getElementById('room-code-banner');
    const startBtn = document.getElementById('btn-start-online');
    if (statusEl) statusEl.textContent = multiplayerManager.status;

    const unsub = multiplayerManager.onEvent((msg) => {
      if (statusEl) statusEl.textContent = multiplayerManager.status;
      if (msg.type === 'ROOM_CREATED' || msg.type === 'ROOM_JOINED') {
        if (codeBanner) codeBanner.textContent = `ROOM: ${msg.code} (${msg.role.toUpperCase()})`;
        if (startBtn) startBtn.style.display = 'inline-block';
      }
      if (msg.type === 'GAME_STARTED') {
        unsub();
        this.cb.onStartLevel(msg.levelId || 'tutorial', 'online');
      }
    });

    this.bindClick('btn-create-room', () => {
      const role = document.getElementById('sel-role').value;
      const levelId = document.getElementById('sel-world').value;
      multiplayerManager.createRoom({
        role,
        characterId: progressManager.getSelectedCharacter(),
        levelId
      });
    });

    this.bindClick('btn-join-room', () => {
      const code = document.getElementById('inp-room-code').value;
      multiplayerManager.joinRoom(code);
    });

    this.bindClick('btn-start-online', () => {
      const levelId = document.getElementById('sel-world').value;
      multiplayerManager.startOnlineGame(progressManager.getSelectedCharacter(), levelId);
    });

    this.bindClick('btn-online-back', () => {
      unsub();
      multiplayerManager.disconnect();
      this.showMainMenu();
    });
  }

  // --- ACHIEVEMENTS ---
  showAchievements() {
    const unlocked = progressManager.data.achievements;
    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel" style="max-width:660px;">
          <div class="game-logo" style="font-size:32px;">ACHIEVEMENTS</div>
          <div class="grid-cards">
            ${ACHIEVEMENTS_3D.map((a) => {
              const has = unlocked.includes(a.id);
              return `
                <div class="card-tile ${has ? 'selected' : ''}">
                  <div style="font-family:Fredoka;font-size:18px;color:${has ? '#fde047' : '#94a3b8'};">${has ? '🏆 ' : '🔒 '}${a.title}</div>
                  <div style="font-size:13px;color:#cbd5e1;">${a.desc}</div>
                </div>
              `;
            }).join('')}
          </div>
          <div style="text-align:center;margin-top:16px;">
            <button class="btn-pill" id="btn-ach-back">← Back</button>
          </div>
        </div>
      </div>
    `;
    this.bindClick('btn-ach-back', () => this.showMainMenu());
  }

  // --- SETTINGS & MOBILE OPTIMIZATION ---
  showSettings(onClose) {
    const a = progressManager.getAudioSettings();
    const s = progressManager.getSettings();

    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel" style="max-width:620px;">
          <div class="game-logo" style="font-size:32px;">SETTINGS & MOBILE</div>
          <div style="display:flex;flex-direction:column;gap:12px;margin-top:14px;">
            <label>Graphics Quality:
              <select id="set-quality" class="btn-pill" style="margin-left:8px;">
                <option value="low" ${s.quality === 'low' ? 'selected' : ''}>Low (Battery / Mid-Range Phone)</option>
                <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>Medium (Balanced 60 FPS)</option>
                <option value="high" ${s.quality === 'high' ? 'selected' : ''}>High (Full Shadows & FX)</option>
              </select>
            </label>
            <label>Touch Controls:
              <select id="set-touch" class="btn-pill" style="margin-left:8px;">
                <option value="auto" ${s.touchControls === 'auto' ? 'selected' : ''}>Auto (Touch / Tablet)</option>
                <option value="on" ${s.touchControls === 'on' ? 'selected' : ''}>Always ON (Show Virtual Joystick)</option>
                <option value="off" ${s.touchControls === 'off' ? 'selected' : ''}>Keyboard Only</option>
              </select>
            </label>
            <label>Button Size (${Math.round(s.buttonScale * 100)}%):
              <input id="set-btn-scale" type="range" min="0.8" max="1.35" step="0.05" value="${s.buttonScale}" style="width:100%;" />
            </label>
            <label>Master Volume (${Math.round(a.master * 100)}%):
              <input id="set-master" type="range" min="0" max="1" step="0.05" value="${a.master}" style="width:100%;" />
            </label>
            <label>Music Volume (${Math.round(a.music * 100)}%):
              <input id="set-music" type="range" min="0" max="1" step="0.05" value="${a.music}" style="width:100%;" />
            </label>
            <label>SFX & Voices (${Math.round(a.sfx * 100)}%):
              <input id="set-sfx" type="range" min="0" max="1" step="0.05" value="${a.sfx}" style="width:100%;" />
            </label>
            <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:6px;">
              <button class="btn-pill ${a.muted ? 'btn-danger' : 'btn-success'}" id="btn-mute">
                ${a.muted ? '🔇 Muted: ON' : '🔊 Sound: ON'}
              </button>
              <button class="btn-pill btn-danger" id="btn-reset-save">🗑 Reset Progress</button>
            </div>
          </div>
          <div style="text-align:center;margin-top:16px;">
            <button class="btn-pill btn-primary" id="btn-close-set">✓ SAVE & CLOSE</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('set-quality').onchange = (e) => {
      this.cb.onQualityChange?.(e.target.value);
    };
    document.getElementById('set-touch').onchange = (e) => {
      progressManager.updateSettings({ touchControls: e.target.value });
    };
    document.getElementById('set-btn-scale').oninput = (e) => {
      progressManager.updateSettings({ buttonScale: Number(e.target.value) });
      this.applyButtonScale();
    };
    document.getElementById('set-master').oninput = (e) => audioManager.updateSettings({ master: Number(e.target.value) });
    document.getElementById('set-music').oninput = (e) => audioManager.updateSettings({ music: Number(e.target.value) });
    document.getElementById('set-sfx').oninput = (e) => {
      const v = Number(e.target.value);
      audioManager.updateSettings({ sfx: v, voice: v });
    };
    this.bindClick('btn-mute', () => {
      audioManager.updateSettings({ muted: !progressManager.getAudioSettings().muted });
      this.showSettings(onClose);
    });
    let resetConfirm = false;
    this.bindClick('btn-reset-save', () => {
      const btn = document.getElementById('btn-reset-save');
      if (!resetConfirm) {
        resetConfirm = true;
        btn.textContent = '⚠ Click Again to Confirm';
      } else {
        progressManager.resetProgress();
        btn.textContent = '✓ Progress Reset';
      }
    });
    this.bindClick('btn-close-set', () => onClose());
  }

  // --- IN-GAME HUD + SIDE EMOTION BUTTONS + MOBILE JOYSTICK ---
  mountGameplayHUD({ worldCfg, characterCfg, movementSystem, emotionSystem, onPause }) {
    const showMobile = this.shouldShowTouchControls();
    const roleLabel =
      multiplayerManager.mode === 'online'
        ? `ONLINE ROOM ${multiplayerManager.roomCode} (${multiplayerManager.role?.toUpperCase()})`
        : 'LOCAL 2-PLAYER CO-OP';

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-card">
          <img class="hud-portrait" src="${characterCfg.portrait}" alt="${characterCfg.name}" />
          <div>
            <div style="font-family:Fredoka;font-size:16px;color:${characterCfg.accentHex};">${characterCfg.name.toUpperCase()} <span id="hud-hearts">❤️❤️❤️</span></div>
            <div class="hud-scores">
              <span class="p1-badge">P1: <b id="hud-p1">0</b></span>
              <span class="p2-badge">P2: <b id="hud-p2">0</b></span>
              <span style="color:#67e8f9;">💎 <b id="hud-crystals">0/0</b></span>
            </div>
          </div>
        </div>

        <div class="hud-card hud-center">
          <div class="hud-world-title">${worldCfg.name} • ${roleLabel}</div>
          <div class="hud-mission" id="hud-mission">Match Emotions (Left Side) + Move/Climb/Dodge/Interact (Right) to reach the Boss!</div>
        </div>

        <div class="hud-card hud-right">
          <div style="font-size:12px;font-weight:800;color:#bae6fd;" id="hud-ability">${characterCfg.abilityName}: READY</div>
          <button class="btn-pill" id="btn-pause">⏸</button>
        </div>
      </div>

      <div id="hud-boss-box" class="boss-hud" style="display:none;">
        <div style="font-family:Fredoka;font-size:14px;color:#fde047;" id="hud-boss-title">BOSS</div>
        <div class="boss-bar-track"><div class="boss-bar-fill" id="hud-boss-fill" style="width:100%;"></div></div>
      </div>

      <div id="hud-toast" class="funny-toast" style="display:none;"></div>

      <!-- SIDE EMOTION BUTTONS DOCK (LEFT) -->
      <div class="emotion-side-dock" id="emotion-side-dock">
        <div class="dock-title">P1 EMOTIONS</div>
        ${EMOTION_LIST.map((emoId, idx) => {
          const emo = EMOTIONS_3D[emoId];
          return `
            <button class="emotion-side-btn" data-emo="${emoId}" style="color:${emo.colorHex};border-color:${emo.colorHex};">
              <span class="emo-ico">${emo.icon}</span>
              <span>${emo.label}</span>
              <span class="emo-key">${idx + 1}</span>
            </button>
          `;
        }).join('')}
      </div>

      ${
        showMobile
          ? `
        <div class="p2-mobile-cluster" id="p2-mobile-cluster">
          <div class="joystick-base" id="virtual-joystick">
            <div class="joystick-knob" id="joystick-knob"></div>
          </div>
          <div class="action-pad">
            <button class="action-btn jump" id="touch-jump">▲ JUMP</button>
            <button class="action-btn" id="touch-crouch">▼ CROUCH</button>
            <button class="action-btn" id="touch-dodge">💨 DODGE</button>
            <button class="action-btn" id="touch-interact">✋ USE</button>
            <button class="action-btn ability" id="touch-ability">⚡ ${characterCfg.abilityName.toUpperCase()}</button>
          </div>
        </div>
      `
          : `
        <div class="p2-desktop-hint">
          P2 Controls: Arrows/WASD Move & Climb • Space Jump • S/Down Crouch • Shift/Q Dodge • E Interact • Enter/R Special Ability
        </div>
      `
      }

      <div id="cutscene-slot"></div>
      <div id="modal-slot"></div>
    `;

    this.hudEls = {
      p1: document.getElementById('hud-p1'),
      p2: document.getElementById('hud-p2'),
      crystals: document.getElementById('hud-crystals'),
      hearts: document.getElementById('hud-hearts'),
      ability: document.getElementById('hud-ability'),
      bossBox: document.getElementById('hud-boss-box'),
      bossTitle: document.getElementById('hud-boss-title'),
      bossFill: document.getElementById('hud-boss-fill'),
      toast: document.getElementById('hud-toast'),
      cutsceneSlot: document.getElementById('cutscene-slot'),
      modalSlot: document.getElementById('modal-slot')
    };

    // Bind Side Emotion Buttons
    this.sideButtons = {};
    this.root.querySelectorAll('.emotion-side-btn').forEach((btn) => {
      const emoId = btn.getAttribute('data-emo');
      this.sideButtons[emoId] = btn;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        audioManager.unlock();
        this.cb.onSelectEmotion(emoId);
      });
    });

    this.highlightEmotion(emotionSystem.current);
    this.bindClick('btn-pause', onPause);

    if (showMobile) {
      this.bindVirtualJoystick(movementSystem);
      this.bindTouchActions(movementSystem);
    }
  }

  bindVirtualJoystick(movementSystem) {
    const base = document.getElementById('virtual-joystick');
    const knob = document.getElementById('joystick-knob');
    if (!base || !knob) return;

    let activePointerId = null;
    const maxRadius = 42;

    const updateStick = (clientX, clientY) => {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      movementSystem.input.moveX = Math.abs(dx) < 6 ? 0 : dx / maxRadius;
      movementSystem.input.moveZ = Math.abs(dy) < 6 ? 0 : dy / maxRadius;
    };

    base.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audioManager.unlock();
      activePointerId = e.pointerId;
      base.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });

    base.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePointerId) return;
      updateStick(e.clientX, e.clientY);
    });

    const resetStick = (e) => {
      if (e.pointerId !== activePointerId) return;
      activePointerId = null;
      knob.style.transform = 'translate(0px, 0px)';
      movementSystem.input.moveX = 0;
      movementSystem.input.moveZ = 0;
    };
    base.addEventListener('pointerup', resetStick);
    base.addEventListener('pointercancel', resetStick);
  }

  bindTouchActions(movementSystem) {
    const bindBtn = (id, onDown, onUp = null) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        audioManager.unlock();
        onDown();
      });
      if (onUp) {
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', onUp);
      }
    };

    bindBtn('touch-jump', () => { movementSystem.input.jumpPressed = true; });
    bindBtn(
      'touch-crouch',
      () => { movementSystem.input.crouch = true; },
      () => { movementSystem.input.crouch = false; }
    );
    bindBtn('touch-dodge', () => { movementSystem.input.dodgePressed = true; });
    bindBtn('touch-interact', () => { movementSystem.input.interactPressed = true; });
    bindBtn('touch-ability', () => { movementSystem.input.abilityPressed = true; });
  }

  highlightEmotion(activeId) {
    for (const [id, btn] of Object.entries(this.sideButtons)) {
      const cfg = EMOTIONS_3D[id];
      const active = id === activeId;
      btn.classList.toggle('active', active);
      btn.style.background = active ? cfg.colorHex : 'rgba(30, 41, 59, 0.9)';
      btn.style.color = active ? '#0b071d' : '#ffffff';
    }
  }

  updateHUD({ snapshot, hearts, abilityProgress, abilityName, activeBoss }) {
    if (!this.hudEls.p1) return;
    this.hudEls.p1.textContent = snapshot.p1Score;
    this.hudEls.p2.textContent = snapshot.p2Score;
    this.hudEls.crystals.textContent = `${snapshot.crystals}/${snapshot.totalCrystals}`;
    this.hudEls.hearts.textContent = '❤️'.repeat(Math.max(0, hearts)) + '🖤'.repeat(Math.max(0, 3 - hearts));
    this.hudEls.ability.textContent =
      abilityProgress >= 1 ? `${abilityName}: READY!` : `${abilityName}: ${Math.round(abilityProgress * 100)}%`;

    if (activeBoss) {
      this.hudEls.bossBox.style.display = 'block';
      const req = EMOTIONS_3D[activeBoss.targetEmotion];
      const stunned = performance.now() < activeBoss.stunUntil;
      this.hudEls.bossTitle.textContent = stunned
        ? `⚡ ${activeBoss.name} STUNNED! P2 ATTACK!`
        : `BOSS: ${activeBoss.name} — P1 Match ${req.icon} ${req.label}!`;
      this.hudEls.bossFill.style.width = `${(activeBoss.hp / activeBoss.maxHp) * 100}%`;
    } else {
      this.hudEls.bossBox.style.display = 'none';
    }
  }

  showToast(msg) {
    const el = this.hudEls.toast;
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      if (el) el.style.display = 'none';
    }, 2400);
  }

  showCutscene(lines, onDone) {
    const slot = this.hudEls.cutsceneSlot;
    if (!slot || !lines || lines.length === 0) {
      onDone?.();
      return;
    }
    let idx = 0;
    const renderLine = () => {
      const line = lines[idx];
      slot.innerHTML = `
        <div class="cutscene-box">
          <div>
            <div style="font-family:Fredoka;font-size:18px;color:#fde047;">${line.speaker}</div>
            <div style="font-size:15px;font-weight:700;color:#f8fafc;margin-top:4px;">${line.text}</div>
          </div>
          <button class="btn-pill btn-success" id="btn-cut-next">${idx + 1 < lines.length ? 'NEXT ▶' : 'LET\'S GO!'}</button>
        </div>
      `;
      this.bindClick('btn-cut-next', () => {
        idx += 1;
        if (idx < lines.length) renderLine();
        else {
          slot.innerHTML = '';
          onDone?.();
        }
      });
    };
    renderLine();
  }

  showPauseModal({ onResume, onRestart, onSettings, onQuit }) {
    const slot = this.hudEls.modalSlot;
    if (!slot) return;
    slot.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel" style="max-width:420px;text-align:center;">
          <div class="game-logo" style="font-size:34px;">PAUSED</div>
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:16px;">
            <button class="btn-pill btn-success" id="pause-resume">▶ Resume</button>
            <button class="btn-pill btn-primary" id="pause-restart">↻ Restart Level</button>
            <button class="btn-pill" id="pause-settings">⚙ Settings & Mobile</button>
            <button class="btn-pill btn-danger" id="pause-quit">🏠 Main Menu</button>
          </div>
        </div>
      </div>
    `;
    this.bindClick('pause-resume', () => { slot.innerHTML = ''; onResume(); });
    this.bindClick('pause-restart', () => { slot.innerHTML = ''; onRestart(); });
    this.bindClick('pause-settings', () => {
      slot.innerHTML = '';
      this.showSettings(() => this.showPauseModal({ onResume, onRestart, onSettings, onQuit }));
    });
    this.bindClick('pause-quit', () => { slot.innerHTML = ''; onQuit(); });
  }

  showLevelSummary({ victory, worldCfg, snapshot, onNext, onReplay, onMenu }) {
    const slot = this.hudEls.modalSlot;
    if (!slot) return;
    slot.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel" style="max-width:560px;text-align:center;">
          <div class="game-logo" style="font-size:36px;color:${victory ? '#4ade80' : '#ff4d6d'};">
            ${victory ? `${worldCfg.name.toUpperCase()} SAVED!` : 'OH NO! MONSTER FAINTED!'}
          </div>
          <p style="color:#bae6fd;font-weight:800;margin:6px 0 14px;">
            ${victory ? `Recovered ${worldCfg.crystalName}!` : 'Try again together — P1 & P2 got this!'}
          </p>
          <div class="card-tile" style="margin-bottom:16px;">
            <div>Player 1 (Emotions) Score: <b style="color:#fde047;">${snapshot.p1Score}</b></div>
            <div>Player 2 (Movement) Score: <b style="color:#38bdf8;">${snapshot.p2Score}</b></div>
            <div>Shared Team Score: <b style="color:#4ade80;">${snapshot.teamScore}</b></div>
            <div>Combos: <b>${snapshot.combos}</b> • Crystals: <b>${snapshot.crystals}/${snapshot.totalCrystals}</b></div>
            <div style="font-family:Fredoka;color:#f9a8d4;font-size:18px;margin-top:4px;">🏆 ${snapshot.mvp}</div>
          </div>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            ${victory && onNext ? '<button class="btn-pill btn-success" id="sum-next">▶ NEXT WORLD</button>' : ''}
            <button class="btn-pill btn-primary" id="sum-replay">↻ REPLAY</button>
            <button class="btn-pill" id="sum-menu">🏠 MAIN MENU</button>
          </div>
        </div>
      </div>
    `;
    if (victory && onNext) this.bindClick('sum-next', onNext);
    this.bindClick('sum-replay', onReplay);
    this.bindClick('sum-menu', onMenu);
  }

  bindClick(id, fn) {
    const el = document.getElementById(id);
    if (!el) return;
    el.onclick = () => {
      audioManager.unlock();
      audioManager.playUI('click');
      fn();
    };
  }
}
