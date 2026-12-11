import {
  CHARACTERS_2D,
  EMOTIONS_2D,
  EMOTION_IDS,
  SKINS_2D,
  WORLDS_2D
} from '../config/worldCatalog.js';
import socketMultiplayer from '../multiplayer/SocketMultiplayer.js';
import audioManager from '../systems/AudioManager.js';
import progressManager from '../systems/ProgressManager.js';

/**
 * Responsive HTML5/CSS3 UI Controller for 2D Emotion Monster:
 * - Main Menu (Create Room, Join Room, Play With Friend, How To Play, Characters, World Map, Settings)
 * - Waiting Room with Shareable Invite URL, Copy Link, 6-Char Room Code, P1/P2 Connection Status
 * - Role-Separated Gameplay Interfaces (P1 Emotion Master vs P2 Body Master vs Local Co-op)
 */
export default class AppUIController {
  constructor(rootEl, callbacks) {
    this.root = rootEl;
    this.cb = callbacks;
    this.hud = {};
    this.sideEmoBtns = {};
    this.selectedWorldId = 'candy_kingdom';
    this.selectedLevelNum = 1;
    this.applyButtonScale();
  }

  applyButtonScale() {
    const scale = progressManager.getSettings().buttonScale || 1;
    document.documentElement.style.setProperty('--btn-scale', String(scale));
  }

  shouldShowTouchForP2() {
    const mode = progressManager.getSettings().touchControls;
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 1024;
  }

  // --- MAIN MENU ---
  showMainMenu() {
    const charId = progressManager.getSelectedCharacter();
    const hero = CHARACTERS_2D[charId];
    const save = progressManager.data;

    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel">
          <div class="game-logo">EMOTION MONSTER</div>
          <p style="text-align:center;color:#bae6fd;font-weight:800;margin-top:2px;">
            2D Cartoon Online Co-op • Two Players Control ONE Monster!
          </p>

          <div class="hero-parade">
            <img src="/assets/characters/bloby_portrait.png" alt="Bloby" />
            <img src="/assets/characters/grumbo_portrait.png" alt="Grumbo" />
            <img src="/assets/characters/zippy_portrait.png" alt="Zippy" />
          </div>

          <div style="text-align:center;font-size:13px;color:#fde047;font-weight:800;margin-bottom:10px;">
            Active Hero: ${hero.name} (${hero.ability}) • Best P1: ${save.bestP1Score} • Best P2: ${save.bestP2Score} • Team Best: ${save.bestTeamScore}
          </div>

          <div class="grid-cards">
            <button class="btn-pill btn-success" id="btn-create-room" style="padding:16px;font-size:19px;">
              🌐 CREATE ROOM<br/><span style="font-family:Nunito;font-size:12px;font-weight:700;">Get Shareable Link & Play as P1</span>
            </button>
            <button class="btn-pill btn-primary" id="btn-join-room" style="padding:16px;font-size:19px;">
              🔗 JOIN ROOM<br/><span style="font-family:Nunito;font-size:12px;font-weight:700;">Enter 6-Character Code as P2</span>
            </button>
            <button class="btn-pill btn-warn" id="btn-play-friend" style="padding:16px;font-size:19px;">
              🎮 PLAY WITH FRIEND<br/><span style="font-family:Nunito;font-size:12px;font-weight:700;">Same-Device 2-Player Co-op</span>
            </button>
            <button class="btn-pill btn-pink" id="btn-how-to-play" style="padding:16px;font-size:19px;">
              ❓ HOW TO PLAY<br/><span style="font-family:Nunito;font-size:12px;font-weight:700;">P1 Emotions + P2 Controls Guide</span>
            </button>
          </div>

          <div style="display:flex;justify-content:center;gap:10px;margin-top:16px;flex-wrap:wrap;">
            <button class="btn-pill" id="btn-chars">👾 Character Selection</button>
            <button class="btn-pill" id="btn-world-map">🗺 World Map (5 Worlds)</button>
            <button class="btn-pill" id="btn-daily">⚡ Daily Challenge</button>
            <button class="btn-pill" id="btn-settings">⚙ Settings</button>
          </div>
        </div>
      </div>
    `;

    this.bindClick('btn-create-room', () => this.handleCreateRoom());
    this.bindClick('btn-join-room', () => this.showJoinRoomPrompt());
    this.bindClick('btn-play-friend', () => this.showWorldMap('local'));
    this.bindClick('btn-how-to-play', () => this.showHowToPlay());
    this.bindClick('btn-chars', () => this.showCharacterSelection(() => this.showMainMenu()));
    this.bindClick('btn-world-map', () => this.showWorldMap('local'));
    this.bindClick('btn-daily', () => {
      this.cb.onStartGame({
        mode: 'local',
        worldId: 'candy_kingdom',
        levelNum: 3,
        characterId: progressManager.getSelectedCharacter(),
        skinId: progressManager.getSkin()
      });
    });
    this.bindClick('btn-settings', () => this.showSettings(() => this.showMainMenu()));
  }

  // --- CREATE ROOM & WAITING SCREEN ---
  async handleCreateRoom() {
    this.showStatusModal('Creating Online Room...', 'Connecting to Emotion Monster Server...');
    const res = await socketMultiplayer.createRoom({
      characterId: progressManager.getSelectedCharacter(),
      skinId: progressManager.getSkin(),
      worldId: this.selectedWorldId,
      levelNum: this.selectedLevelNum
    });
    if (!res?.ok) {
      this.showStatusModal('Connection Error', res?.error || 'Failed to create room.', true);
      return;
    }
    this.showWaitingRoom();
  }

  // --- JOIN ROOM SCREEN (SUPPORTS /room/ABC123 OR MANUAL 6-CHAR CODE) ---
  showJoinRoomPrompt(prefillCode = '') {
    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel" style="max-width:520px;text-align:center;">
          <div class="game-logo" style="font-size:34px;">JOIN ROOM</div>
          <p style="color:#bae6fd;font-size:14px;margin:8px 0 14px;">
            Enter the 6-character room code shared by Player 1 to join as <b>BODY MASTER (Player 2)</b>.
          </p>
          <input id="inp-join-code" maxlength="6" value="${prefillCode}" placeholder="ABC123"
            style="width:100%;padding:14px;border-radius:14px;border:3px solid #38bdf8;background:#0f172a;color:#fde047;font-family:Fredoka;font-size:28px;text-align:center;letter-spacing:6px;text-transform:uppercase;" />
          <div id="join-err" style="color:#fb7185;font-weight:800;font-size:13px;min-height:22px;margin-top:8px;"></div>
          <div style="display:flex;justify-content:center;gap:12px;margin-top:12px;">
            <button class="btn-pill btn-success" id="btn-do-join">🚀 JOIN ROOM</button>
            <button class="btn-pill" id="btn-join-back">← Back</button>
          </div>
        </div>
      </div>
    `;

    this.bindClick('btn-do-join', async () => {
      const code = document.getElementById('inp-join-code').value;
      const errEl = document.getElementById('join-err');
      errEl.textContent = 'Joining room...';
      const res = await socketMultiplayer.joinRoom(code);
      if (!res?.ok) {
        errEl.textContent = res?.error || 'Unable to join room.';
        return;
      }
      this.showWaitingRoom();
    });
    this.bindClick('btn-join-back', () => this.showMainMenu());
  }

  showWaitingRoom() {
    const renderRoom = () => {
      const meta = socketMultiplayer.roomMeta || {
        code: socketMultiplayer.roomCode,
        characterId: progressManager.getSelectedCharacter(),
        skinId: progressManager.getSkin(),
        worldId: this.selectedWorldId,
        levelNum: this.selectedLevelNum,
        p1Connected: socketMultiplayer.role === 'p1',
        p2Connected: socketMultiplayer.role === 'p2'
      };
      const inviteUrl = socketMultiplayer.getInvitationUrl(meta.code);
      const hero = CHARACTERS_2D[meta.characterId] || CHARACTERS_2D.bloby;
      const bothReady = meta.p1Connected && meta.p2Connected;

      this.root.innerHTML = `
        <div class="modal-backdrop">
          <div class="menu-panel" style="max-width:720px;">
            <div class="game-logo" style="font-size:32px;">ROOM WAITING LOUNGE</div>
            <div style="text-align:center;margin:10px 0;">
              <div style="font-size:13px;color:#cbd5e1;">6-CHARACTER ROOM CODE</div>
              <div style="font-family:Fredoka;font-size:40px;color:#fde047;letter-spacing:8px;">${meta.code}</div>
              <div style="display:flex;gap:8px;justify-content:center;align-items:center;margin-top:8px;flex-wrap:wrap;">
                <input readonly id="invite-url-box" value="${inviteUrl}"
                  style="width:min(420px,80vw);padding:8px 12px;border-radius:10px;border:1px solid #475569;background:#09061a;color:#bae6fd;font-size:13px;" />
                <button class="btn-pill btn-primary" id="btn-copy-link">📋 COPY LINK</button>
              </div>
              <div id="copy-toast" style="color:#4ade80;font-size:12px;font-weight:800;min-height:18px;margin-top:4px;"></div>
            </div>

            <div class="grid-cards">
              <div class="card-tile ${meta.p1Connected ? 'selected' : ''}" style="text-align:center;">
                <div style="font-family:Fredoka;font-size:18px;color:#fde047;">PLAYER 1 — EMOTION MASTER</div>
                <div style="font-weight:900;color:${meta.p1Connected ? '#4ade80' : '#94a3b8'};">
                  ${meta.p1Connected ? '● PLAYER 1 CONNECTED' : '○ Waiting for P1...'}
                </div>
                ${socketMultiplayer.role === 'p1' ? '<div style="font-size:12px;color:#38bdf8;">(YOU)</div>' : ''}
              </div>

              <div class="card-tile ${meta.p2Connected ? 'selected' : ''}" style="text-align:center;">
                <div style="font-family:Fredoka;font-size:18px;color:#38bdf8;">PLAYER 2 — BODY MASTER</div>
                <div style="font-weight:900;color:${meta.p2Connected ? '#4ade80' : '#94a3b8'};">
                  ${meta.p2Connected ? '● PLAYER 2 CONNECTED' : '○ Waiting for Player 2 via Link/Code...'}
                </div>
                ${socketMultiplayer.role === 'p2' ? '<div style="font-size:12px;color:#38bdf8;">(YOU)</div>' : ''}
              </div>
            </div>

            <div class="card-tile" style="margin-top:12px;flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:12px;">
                <img src="${hero.portrait}" alt="${hero.name}" style="width:60px;height:60px;object-fit:contain;" />
                <div>
                  <div style="font-family:Fredoka;font-size:18px;color:${hero.accentHex};">Shared Monster: ${hero.name}</div>
                  <div style="font-size:12px;color:#cbd5e1;">World: <b>${WORLDS_2D.find((w) => w.id === meta.worldId)?.name || 'Candy Kingdom'}</b> • Level ${meta.levelNum}</div>
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <select id="wait-world" class="btn-pill" style="font-size:13px;">
                  ${WORLDS_2D.map((w) => `<option value="${w.id}" ${w.id === meta.worldId ? 'selected' : ''}>${w.name}</option>`).join('')}
                </select>
                <select id="wait-level" class="btn-pill" style="font-size:13px;">
                  ${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}" ${n === meta.levelNum ? 'selected' : ''}>${n === 6 ? 'Boss Stage' : `Level ${n}`}</option>`).join('')}
                </select>
              </div>
            </div>

            <div style="display:flex;justify-content:center;gap:12px;margin-top:16px;flex-wrap:wrap;">
              <button class="btn-pill ${bothReady ? 'btn-success' : ''}" id="btn-wait-start" ${bothReady ? '' : 'disabled style="opacity:0.5;cursor:not-allowed;"'}>
                ${bothReady ? '▶ START GAME TOGETHER' : '⏳ WAITING FOR BOTH PLAYERS...'}
              </button>
              <button class="btn-pill btn-danger" id="btn-wait-leave">Leave Room</button>
            </div>
          </div>
        </div>
      `;

      this.bindClick('btn-copy-link', async () => {
        try {
          await navigator.clipboard.writeText(inviteUrl);
          document.getElementById('copy-toast').textContent = '✓ Invitation URL copied to clipboard!';
        } catch {
          const inp = document.getElementById('invite-url-box');
          inp.select();
          document.execCommand('copy');
          document.getElementById('copy-toast').textContent = '✓ Invitation URL selected & copied!';
        }
      });

      document.getElementById('wait-world').onchange = (e) => {
        socketMultiplayer.selectWorldLevel(e.target.value, Number(document.getElementById('wait-level').value));
      };
      document.getElementById('wait-level').onchange = (e) => {
        socketMultiplayer.selectWorldLevel(document.getElementById('wait-world').value, Number(e.target.value));
      };

      this.bindClick('btn-wait-start', () => {
        if (!bothReady) return;
        socketMultiplayer.startGame({
          characterId: meta.characterId,
          skinId: meta.skinId,
          worldId: meta.worldId,
          levelNum: meta.levelNum
        });
      });

      this.bindClick('btn-wait-leave', () => {
        unsub();
        socketMultiplayer.leaveRoom();
        this.showMainMenu();
      });
    };

    const unsub = socketMultiplayer.on((ev, data) => {
      if (ev === 'room_update') renderRoom();
      if (ev === 'game_started') {
        unsub();
        this.cb.onStartGame({
          mode: 'online',
          worldId: data.room.worldId,
          levelNum: data.room.levelNum,
          characterId: data.room.characterId,
          skinId: data.room.skinId,
          initialSnapshot: data.snapshot
        });
      }
    });

    renderRoom();
  }

  // --- WORLD MAP SCREEN (5 INTERCONNECTED ISLANDS) ---
  showWorldMap(mode = 'local') {
    const selected = WORLDS_2D.find((w) => w.id === this.selectedWorldId) || WORLDS_2D[0];
    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel">
          <div class="game-logo" style="font-size:32px;">WORLD MAP — 5 MAGICAL ISLANDS</div>

          <div class="world-map-board">
            ${WORLDS_2D.map(
              (w) => `
              <div class="world-island-node ${w.id === selected.id ? 'active' : ''}"
                data-map-world="${w.id}" style="left:${w.mapPos.x}%;top:${w.mapPos.y}%;">
                <img src="${w.bgUrl}" alt="${w.name}" />
                <div style="font-family:Fredoka;font-size:13px;color:#fde047;margin-top:3px;">${w.index}. ${w.name}</div>
              </div>
            `
            ).join('')}
          </div>

          <div class="card-tile" style="margin-top:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
              <div>
                <div style="font-family:Fredoka;font-size:20px;color:#38bdf8;">${selected.name}</div>
                <div style="font-size:13px;color:#cbd5e1;">${selected.subtitle} • Final Boss: <b>${selected.bossName}</b></div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                ${[1, 2, 3, 4, 5, 6]
                  .map((lvl) => {
                    const stars = progressManager.getLevelStars(selected.id, lvl);
                    const unlocked = progressManager.isLevelUnlocked(selected.id, lvl);
                    const label = lvl === 6 ? '👑 BOSS' : `LVL ${lvl}`;
                    return `
                      <button class="btn-pill ${unlocked ? (lvl === 6 ? 'btn-danger' : 'btn-success') : ''}"
                        data-play-lvl="${lvl}" ${unlocked ? '' : 'disabled style="opacity:0.45;cursor:not-allowed;"'}>
                        ${label} ${stars > 0 ? '★'.repeat(stars) : ''}
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          </div>

          <div style="text-align:center;margin-top:14px;">
            <button class="btn-pill" id="btn-map-back">← Main Menu</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll('[data-map-world]').forEach((el) => {
      el.onclick = () => {
        this.selectedWorldId = el.getAttribute('data-map-world');
        audioManager.playUI('click');
        this.showWorldMap(mode);
      };
    });

    this.root.querySelectorAll('[data-play-lvl]').forEach((btn) => {
      btn.onclick = () => {
        const lvl = Number(btn.getAttribute('data-play-lvl'));
        this.selectedLevelNum = lvl;
        this.cb.onStartGame({
          mode,
          worldId: selected.id,
          levelNum: lvl,
          characterId: progressManager.getSelectedCharacter(),
          skinId: progressManager.getSkin()
        });
      };
    });

    this.bindClick('btn-map-back', () => this.showMainMenu());
  }

  // --- CHARACTER SELECTION & SKINS ---
  showCharacterSelection(onDone) {
    const sel = progressManager.getSelectedCharacter();
    const curSkin = progressManager.getSkin();

    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel">
          <div class="game-logo" style="font-size:34px;">CHARACTER & SKIN SELECTION</div>
          <div class="grid-cards">
            ${Object.values(CHARACTERS_2D)
              .map(
                (c) => `
              <div class="card-tile ${c.id === sel ? 'selected' : ''}" style="text-align:center;">
                <img src="${c.portrait}" alt="${c.name}" style="width:94px;height:94px;object-fit:contain;margin:0 auto;" />
                <div style="font-family:Fredoka;font-size:22px;color:${c.accentHex};">${c.name}</div>
                <div style="font-size:13px;color:#fde047;font-weight:800;">⚡ ${c.ability}</div>
                <div style="font-size:12px;color:#cbd5e1;">${c.personality}</div>
                <button class="btn-pill ${c.id === sel ? 'btn-success' : ''}" data-char-pick="${c.id}">
                  ${c.id === sel ? '✓ SELECTED' : 'SELECT'}
                </button>
              </div>
            `
              )
              .join('')}
          </div>

          <div style="text-align:center;margin-top:14px;">
            <div style="font-family:Fredoka;font-size:16px;color:#bae6fd;margin-bottom:8px;">Skins & Costumes</div>
            <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
              ${SKINS_2D.map(
                (sk) => `
                <button class="btn-pill ${sk.id === curSkin ? 'btn-primary' : ''}" data-skin-pick="${sk.id}">
                  ${sk.icon} ${sk.name}
                </button>
              `
              ).join('')}
            </div>
          </div>

          <div style="text-align:center;margin-top:16px;">
            <button class="btn-pill btn-success" id="btn-char-done">✓ CONFIRM</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll('[data-char-pick]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-char-pick');
        progressManager.setSelectedCharacter(id);
        audioManager.unlock();
        audioManager.playEmotionVoice(id, 'happy');
        socketMultiplayer.selectCharacter(id, progressManager.getSkin());
        this.showCharacterSelection(onDone);
      };
    });

    this.root.querySelectorAll('[data-skin-pick]').forEach((btn) => {
      btn.onclick = () => {
        const skinId = btn.getAttribute('data-skin-pick');
        progressManager.setSkin(skinId);
        audioManager.playUI('click');
        socketMultiplayer.selectCharacter(progressManager.getSelectedCharacter(), skinId);
        this.showCharacterSelection(onDone);
      };
    });

    this.bindClick('btn-char-done', onDone);
  }

  // --- HOW TO PLAY ---
  showHowToPlay() {
    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel" style="max-width:740px;">
          <div class="game-logo" style="font-size:32px;">HOW TO PLAY — TWO PLAYERS, ONE MONSTER</div>
          <div class="grid-cards">
            <div class="card-tile">
              <div style="font-family:Fredoka;font-size:19px;color:#fde047;">PLAYER 1 — EMOTION MASTER</div>
              <div style="font-size:13px;line-height:1.55;">
                • <b>ANGRY (Red / 1)</b>: Smash walls & ground attack!<br/>
                • <b>HAPPY (Yellow / 2)</b>: Super bouncy jumps & jelly pads!<br/>
                • <b>SCARED (Blue / 3)</b>: Run fast, reveal ghost paths & dodge foes!<br/>
                • <b>SAD (Purple / 4)</b>: Shrink small to squeeze tunnels & press switches!<br/>
                • <b>EXCITED (Orange / 5)</b>: Speed boost, dash & power gear mechanisms!
              </div>
            </div>
            <div class="card-tile">
              <div style="font-family:Fredoka;font-size:19px;color:#38bdf8;">PLAYER 2 — BODY MASTER</div>
              <div style="font-size:13px;line-height:1.55;">
                • <b>Move Left / Right</b>: Arrows / A-D or Touch Buttons<br/>
                • <b>Jump</b>: Space / Up / W or Jump Button<br/>
                • <b>Crouch</b>: Down / S or Crouch Button<br/>
                • <b>Interact / Dash / Smash</b>: E / Enter or Interact Button<br/>
                • <b>Boss Fights</b>: P1 matches Boss shield emotion, P2 stomps or hits!
              </div>
            </div>
          </div>
          <div style="text-align:center;margin-top:16px;">
            <button class="btn-pill btn-primary" id="btn-htp-close">GOT IT!</button>
          </div>
        </div>
      </div>
    `;
    this.bindClick('btn-htp-close', () => this.showMainMenu());
  }

  // --- SETTINGS ---
  showSettings(onClose) {
    const a = progressManager.getAudioSettings();
    const s = progressManager.getSettings();

    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel" style="max-width:580px;">
          <div class="game-logo" style="font-size:30px;">SETTINGS & MOBILE</div>
          <div style="display:flex;flex-direction:column;gap:12px;margin-top:12px;">
            <label>Graphics Quality:
              <select id="s-qual" class="btn-pill" style="margin-left:8px;">
                <option value="low" ${s.quality === 'low' ? 'selected' : ''}>Low (Mid-Range Phones)</option>
                <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>Medium (Balanced 60 FPS)</option>
                <option value="high" ${s.quality === 'high' ? 'selected' : ''}>High (Full Particles)</option>
              </select>
            </label>
            <label>Touch Controls:
              <select id="s-touch" class="btn-pill" style="margin-left:8px;">
                <option value="auto" ${s.touchControls === 'auto' ? 'selected' : ''}>Auto (Mobile/Tablet)</option>
                <option value="on" ${s.touchControls === 'on' ? 'selected' : ''}>Always ON</option>
                <option value="off" ${s.touchControls === 'off' ? 'selected' : ''}>Keyboard Only</option>
              </select>
            </label>
            <label>Control Button Size (${Math.round(s.buttonScale * 100)}%):
              <input id="s-scale" type="range" min="0.8" max="1.35" step="0.05" value="${s.buttonScale}" style="width:100%;" />
            </label>
            <label>Master Volume (${Math.round(a.master * 100)}%):
              <input id="s-master" type="range" min="0" max="1" step="0.05" value="${a.master}" style="width:100%;" />
            </label>
            <label>Music Volume (${Math.round(a.music * 100)}%):
              <input id="s-music" type="range" min="0" max="1" step="0.05" value="${a.music}" style="width:100%;" />
            </label>
            <label>SFX & Voice (${Math.round(a.sfx * 100)}%):
              <input id="s-sfx" type="range" min="0" max="1" step="0.05" value="${a.sfx}" style="width:100%;" />
            </label>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
              <button class="btn-pill ${a.muted ? 'btn-danger' : 'btn-success'}" id="s-mute">${a.muted ? '🔇 Muted' : '🔊 Sound ON'}</button>
              <button class="btn-pill btn-danger" id="s-reset">🗑 Reset Save</button>
            </div>
          </div>
          <div style="text-align:center;margin-top:16px;">
            <button class="btn-pill btn-primary" id="s-close">✓ DONE</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('s-qual').onchange = (e) => progressManager.updateSettings({ quality: e.target.value });
    document.getElementById('s-touch').onchange = (e) => progressManager.updateSettings({ touchControls: e.target.value });
    document.getElementById('s-scale').oninput = (e) => {
      progressManager.updateSettings({ buttonScale: Number(e.target.value) });
      this.applyButtonScale();
    };
    document.getElementById('s-master').oninput = (e) => audioManager.updateSettings({ master: Number(e.target.value) });
    document.getElementById('s-music').oninput = (e) => audioManager.updateSettings({ music: Number(e.target.value) });
    document.getElementById('s-sfx').oninput = (e) => {
      const v = Number(e.target.value);
      audioManager.updateSettings({ sfx: v, voice: v });
    };
    this.bindClick('s-mute', () => {
      audioManager.updateSettings({ muted: !progressManager.getAudioSettings().muted });
      this.showSettings(onClose);
    });
    let confirmed = false;
    this.bindClick('s-reset', () => {
      const b = document.getElementById('s-reset');
      if (!confirmed) {
        confirmed = true;
        b.textContent = '⚠ Click Again to Reset';
      } else {
        progressManager.resetProgress();
        b.textContent = '✓ Save Reset';
      }
    });
    this.bindClick('s-close', onClose);
  }

  showStatusModal(title, msg, showBack = false) {
    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel" style="max-width:460px;text-align:center;">
          <div class="game-logo" style="font-size:30px;">${title}</div>
          <p style="color:#cbd5e1;margin:12px 0;">${msg}</p>
          ${showBack ? '<button class="btn-pill" id="btn-status-back">← Back</button>' : ''}
        </div>
      </div>
    `;
    if (showBack) this.bindClick('btn-status-back', () => this.showMainMenu());
  }

  // --- IN-GAME ROLE-SPECIFIC INTERFACES ---
  mountGameplayUI({ mode, role, world, levelNum, characterId, gameScene, onPause }) {
    const hero = CHARACTERS_2D[characterId] || CHARACTERS_2D.bloby;
    const showP1Controls = mode === 'local' || role === 'p1';
    const showP2Touch = (mode === 'local' || role === 'p2') && (role === 'p2' || this.shouldShowTouchForP2());
    const connBadge =
      mode === 'online'
        ? `ONLINE • ROOM ${socketMultiplayer.roomCode} (${role.toUpperCase()})`
        : 'LOCAL CO-OP (P1 + P2)';

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-card">
          <img src="${hero.portrait}" alt="${hero.name}" style="width:42px;height:42px;object-fit:contain;" />
          <div>
            <div style="font-family:Fredoka;font-size:15px;color:${hero.accentHex};">${hero.name} <span id="g-hearts">❤️❤️❤️</span></div>
            <div style="font-size:12px;font-weight:800;">
              <span style="color:#facc15;">P1: <b id="g-p1">0</b></span> •
              <span style="color:#38bdf8;">P2: <b id="g-p2">0</b></span> •
              <span style="color:#4ade80;">TEAM: <b id="g-team">0</b></span>
            </div>
          </div>
        </div>

        <div class="hud-card hud-center">
          <div style="font-family:Fredoka;font-size:14px;color:#fde047;">${world.name} — ${levelNum === 6 ? 'BOSS STAGE' : `Level ${levelNum}`}</div>
          <div style="display:flex;gap:8px;align-items:center;justify-content:center;font-size:12px;">
            <span class="conn-pill" id="g-conn">${connBadge}</span>
            <span id="g-emotion-tag" style="font-weight:800;color:#fff;">HAPPY</span>
          </div>
        </div>

        <div class="hud-card">
          <button class="btn-pill" id="g-pause">⏸</button>
        </div>
      </div>

      ${
        showP1Controls
          ? `
        <div class="emotion-side-dock ${role === 'p1' ? 'role-spotlight' : ''}" id="p1-emo-dock">
          <div style="font-family:Fredoka;font-size:11px;text-align:center;color:#fde047;">P1 EMOTION MASTER</div>
          ${EMOTION_IDS.map((emoId, idx) => {
            const e = EMOTIONS_2D[emoId];
            return `
              <button class="emotion-side-btn" data-emo="${emoId}" style="background:${e.colorHex}22;border-color:${e.colorHex};color:${e.colorHex};">
                <span>${e.label}</span>
                <span style="margin-left:auto;font-size:11px;opacity:0.8;">[${idx + 1}]</span>
              </button>
            `;
          }).join('')}
        </div>
      `
          : `
        <div class="emotion-side-dock" style="pointer-events:none;opacity:0.85;">
          <div style="font-family:Fredoka;font-size:11px;color:#fde047;">P1 CONTROLS EMOTIONS</div>
          <div id="p2-partner-emo" style="font-family:Fredoka;font-size:18px;color:#facc15;text-align:center;">HAPPY</div>
        </div>
      `
      }

      ${
        showP2Touch
          ? `
        <div class="p2-touch-dock">
          <div style="display:flex;gap:8px;">
            <button class="p2-touch-btn" id="p2-left" style="width:74px;">◀ LEFT</button>
            <button class="p2-touch-btn" id="p2-right" style="width:74px;">RIGHT ▶</button>
          </div>
          <div class="p2-btn-cluster">
            <button class="p2-touch-btn jump" id="p2-jump">▲ JUMP</button>
            <button class="p2-touch-btn" id="p2-crouch">▼ CROUCH</button>
            <button class="p2-touch-btn interact" id="p2-interact">⚡ USE</button>
          </div>
        </div>
      `
          : mode === 'local' || role === 'p2'
          ? `<div class="p2-desktop-hint">P2 BODY MASTER: ◀ ▶ / A-D Move • Space/▲ Jump • S/▼ Crouch • E/Enter Interact</div>`
          : `<div class="p2-desktop-hint">Partner (P2) Controls Body Movement</div>`
      }

      <div id="g-banner" style="position:absolute;top:86px;left:50%;transform:translateX(-50%);display:none;background:rgba(15,10,42,0.92);border:2px solid #fde047;border-radius:999px;padding:7px 18px;font-family:Fredoka;color:#fde047;"></div>
      <div id="g-modal-slot"></div>
    `;

    this.hud = {
      hearts: document.getElementById('g-hearts'),
      p1: document.getElementById('g-p1'),
      p2: document.getElementById('g-p2'),
      team: document.getElementById('g-team'),
      emoTag: document.getElementById('g-emotion-tag'),
      partnerEmo: document.getElementById('p2-partner-emo'),
      banner: document.getElementById('g-banner'),
      modalSlot: document.getElementById('g-modal-slot')
    };

    this.sideEmoBtns = {};
    this.root.querySelectorAll('[data-emo]').forEach((btn) => {
      const emoId = btn.getAttribute('data-emo');
      this.sideEmoBtns[emoId] = btn;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        audioManager.unlock();
        gameScene.selectEmotion(emoId);
      });
    });

    if (showP2Touch) {
      const bindHold = (id, key) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          audioManager.unlock();
          gameScene.setTouchP2(key, true);
        });
        const rel = () => gameScene.setTouchP2(key, false);
        el.addEventListener('pointerup', rel);
        el.addEventListener('pointercancel', rel);
        el.addEventListener('pointerleave', rel);
      };
      bindHold('p2-left', 'left');
      bindHold('p2-right', 'right');
      bindHold('p2-jump', 'jump');
      bindHold('p2-crouch', 'crouch');
      bindHold('p2-interact', 'interact');
    }

    this.bindClick('g-pause', onPause);
  }

  syncGameplayHUD(snapshot) {
    if (!this.hud.p1) return;
    this.hud.p1.textContent = snapshot.p1Score;
    this.hud.p2.textContent = snapshot.p2Score;
    this.hud.team.textContent = snapshot.teamScore;
    const h = snapshot.monster.hearts;
    this.hud.hearts.textContent = '❤️'.repeat(Math.max(0, h)) + '🖤'.repeat(Math.max(0, 3 - h));

    const emo = snapshot.monster.emotion;
    const emoCfg = EMOTIONS_2D[emo] || EMOTIONS_2D.happy;
    this.hud.emoTag.textContent = emoCfg.label;
    this.hud.emoTag.style.color = emoCfg.colorHex;
    if (this.hud.partnerEmo) {
      this.hud.partnerEmo.textContent = emoCfg.label;
      this.hud.partnerEmo.style.color = emoCfg.colorHex;
    }

    for (const [id, btn] of Object.entries(this.sideEmoBtns)) {
      const cfg = EMOTIONS_2D[id];
      const active = id === emo;
      btn.classList.toggle('active', active);
      btn.style.background = active ? cfg.colorHex : `${cfg.colorHex}22`;
      btn.style.color = active ? '#09061a' : cfg.colorHex;
    }
  }

  showGameplayBanner(msg, persist = false) {
    if (!this.hud.banner) return;
    this.hud.banner.textContent = msg;
    this.hud.banner.style.display = 'block';
    clearTimeout(this.bannerTimer);
    if (!persist) {
      this.bannerTimer = setTimeout(() => {
        if (this.hud.banner) this.hud.banner.style.display = 'none';
      }, 2800);
    }
  }

  hideGameplayBanner() {
    if (this.hud.banner) this.hud.banner.style.display = 'none';
  }

  showPauseMenu({ onResume, onRestart, onQuit }) {
    if (!this.hud.modalSlot) return;
    this.hud.modalSlot.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel" style="max-width:420px;text-align:center;">
          <div class="game-logo" style="font-size:34px;">PAUSED</div>
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:16px;">
            <button class="btn-pill btn-success" id="pm-resume">▶ Resume</button>
            <button class="btn-pill btn-primary" id="pm-restart">↻ Restart Level</button>
            <button class="btn-pill btn-danger" id="pm-quit">🏠 Main Menu</button>
          </div>
        </div>
      </div>
    `;
    this.bindClick('pm-resume', () => { this.hud.modalSlot.innerHTML = ''; onResume(); });
    this.bindClick('pm-restart', () => { this.hud.modalSlot.innerHTML = ''; onRestart(); });
    this.bindClick('pm-quit', () => { this.hud.modalSlot.innerHTML = ''; onQuit(); });
  }

  showLevelComplete({ victory, snapshot, world, levelNum, onNext, onReplay, onMenu }) {
    if (!this.hud.modalSlot) return;
    this.hud.modalSlot.innerHTML = `
      <div class="modal-backdrop">
        <div class="menu-panel" style="max-width:520px;text-align:center;">
          <div class="game-logo" style="font-size:34px;color:${victory ? '#4ade80' : '#ef4444'};">
            ${victory ? `${world.name.toUpperCase()} CLEAR!` : 'TRY AGAIN!'}
          </div>
          <p style="color:#fde047;font-weight:800;margin:6px 0 12px;">
            ${victory ? `★★★ ${levelNum === 6 ? `${world.bossName} Defeated!` : `Level ${levelNum} Complete!`}` : 'Cooperate together to overcome the obstacles!'}
          </p>
          <div class="card-tile" style="margin-bottom:14px;">
            <div>Player 1 (Emotion Master): <b style="color:#facc15;">${snapshot.p1Score}</b></div>
            <div>Player 2 (Body Master): <b style="color:#38bdf8;">${snapshot.p2Score}</b></div>
            <div>Team Score: <b style="color:#4ade80;">${snapshot.teamScore}</b></div>
          </div>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            ${victory && onNext ? '<button class="btn-pill btn-success" id="lc-next">▶ NEXT LEVEL</button>' : ''}
            <button class="btn-pill btn-primary" id="lc-replay">↻ REPLAY</button>
            <button class="btn-pill" id="lc-menu">🏠 MAIN MENU</button>
          </div>
        </div>
      </div>
    `;
    if (victory && onNext) this.bindClick('lc-next', onNext);
    this.bindClick('lc-replay', onReplay);
    this.bindClick('lc-menu', onMenu);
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
