import Phaser from 'phaser';
import { CHARACTERS, GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import socketMultiplayer from '../multiplayer/SocketMultiplayer.js';
import audioManager from '../systems/AudioManager.js';
import progressManager from '../systems/ProgressManager.js';

/**
 * Online Co-op Room Waiting & Join Screen (integrated into the First Version).
 * Uses a clean DOM overlay for shareable /room/CODE link copying & 6-char room code input,
 * while rendering the animated Phaser 3 background & monster showcase behind it.
 */
export default class RoomLobbyScene extends Phaser.Scene {
  constructor() {
    super({ key: 'RoomLobbyScene' });
  }

  init(data) {
    this.initialJoinCode = data?.joinCode || '';
    this.initialAction = data?.action || (this.initialJoinCode ? 'join' : 'menu');
  }

  create() {
    this.sceneToken = `room_lobby_${Date.now()}`;
    audioManager.setSceneToken(this.sceneToken);
    audioManager.stopBossAudio();
    audioManager.stopAmbience();

    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_emotion_portal');
    bg.setScale(Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height));
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x070416, 0.58);

    this.overlay = document.getElementById('room-dom-overlay');
    this.unsubNet = socketMultiplayer.on((ev, payload) => {
      if (ev === 'room_update') {
        this.renderWaitingView();
      } else if (ev === 'game_started') {
        this.closeOverlay();
        const mode = payload?.room?.mode || 'story';
        const chapterId = payload?.room?.levelNum || 1;
        if (mode === 'unlimited') {
          this.scene.start('UnlimitedModeScene', { view: 'play', online: true });
        } else {
          this.scene.start('StoryModeScene', { view: 'play', chapterId, online: true });
        }
      } else if (ev === 'room_error') {
        const err = document.getElementById('lobby-err');
        if (err) err.textContent = payload?.message || 'Room error';
      }
    });

    this.events.once('shutdown', () => {
      this.closeOverlay();
      if (this.unsubNet) this.unsubNet();
    });

    if (this.initialAction === 'create') {
      this.doCreateRoom();
    } else if (this.initialJoinCode) {
      this.renderJoinView(this.initialJoinCode);
    } else {
      this.renderChoiceView();
    }
  }

  openOverlay(html) {
    if (!this.overlay) return;
    this.overlay.innerHTML = html;
    this.overlay.classList.add('open');
  }

  closeOverlay() {
    if (!this.overlay) return;
    this.overlay.classList.remove('open');
    this.overlay.innerHTML = '';
  }

  renderChoiceView() {
    this.openOverlay(`
      <div class="room-card">
        <h2>ONLINE 2-PLAYER ROOM</h2>
        <p style="color:#cbd5e1;font-size:14px;margin-bottom:16px;">
          Play together from two separate devices! Player 1 controls Emotions; Player 2 controls Movement & Abilities on the same monster.
        </p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button class="room-btn green" id="rl-create">🌐 CREATE NEW ROOM (Get Shareable Link)</button>
          <button class="room-btn blue" id="rl-join">🔗 JOIN USING ROOM CODE</button>
          <button class="room-btn" id="rl-back">← Back to Main Menu</button>
        </div>
      </div>
    `);

    document.getElementById('rl-create').onclick = () => {
      audioManager.playUI('click');
      this.doCreateRoom();
    };
    document.getElementById('rl-join').onclick = () => {
      audioManager.playUI('click');
      this.renderJoinView('');
    };
    document.getElementById('rl-back').onclick = () => {
      audioManager.playUI('back');
      this.closeOverlay();
      this.scene.start('MainMenuScene');
    };
  }

  async doCreateRoom() {
    this.openOverlay(`
      <div class="room-card">
        <h2>CREATING ROOM...</h2>
        <p style="color:#bae6fd;margin:10px 0;">Connecting to Emotion Monster multiplayer server...</p>
      </div>
    `);

    const res = await socketMultiplayer.createRoom({
      characterId: progressManager.getSelectedCharacter(),
      worldId: 'story',
      levelNum: progressManager.getNextPlayableChapter()
    });

    if (!res?.ok) {
      this.openOverlay(`
        <div class="room-card">
          <h2 style="color:#fb7185;">COULDN’T CREATE A ROOM</h2>
          <p style="color:#cbd5e1;font-size:14px;margin:10px 0;">${res?.error || 'The multiplayer server could not be reached.'}</p>
          <p style="color:#fde047;font-size:13px;margin-bottom:14px;">Check your internet connection and retry. You can also play Local Co-op on one device anytime!</p>
          <div style="display:flex;gap:10px;justify-content:center;">
            <button class="room-btn green" id="rl-retry">↻ Retry</button>
            <button class="room-btn" id="rl-cancel">← Back</button>
          </div>
        </div>
      `);
      document.getElementById('rl-retry').onclick = () => this.doCreateRoom();
      document.getElementById('rl-cancel').onclick = () => {
        this.closeOverlay();
        this.scene.start('MainMenuScene');
      };
      return;
    }

    this.renderWaitingView();
  }

  renderJoinView(prefillCode) {
    this.openOverlay(`
      <div class="room-card">
        <h2>JOIN ONLINE ROOM</h2>
        <p style="color:#bae6fd;font-size:14px;margin-bottom:12px;">
          ${
            prefillCode
              ? `Room link detected! Click <b>JOIN ROOM</b> below to connect as Player 2.`
              : `Enter the 6-character Room Code shared by Player 1:`
          }
        </p>
        <input id="rl-code-input" maxlength="8" value="${prefillCode}" placeholder="ABC123"
          style="width:100%;padding:12px;border-radius:12px;border:2px solid #38bdf8;background:#09061a;color:#fde047;font-family:Fredoka,sans-serif;font-size:28px;text-align:center;letter-spacing:6px;text-transform:uppercase;user-select:text;-webkit-user-select:text;" />
        <div id="lobby-err" style="color:#fb7185;font-size:13px;font-weight:800;min-height:22px;margin-top:8px;"></div>
        <div style="display:flex;gap:10px;justify-content:center;margin-top:10px;">
          <button class="room-btn green" id="rl-join-go">🚀 JOIN ROOM</button>
          <button class="room-btn" id="rl-join-back">← Back</button>
        </div>
      </div>
    `);

    document.getElementById('rl-join-go').onclick = async () => {
      audioManager.playUI('click');
      const code = document.getElementById('rl-code-input').value;
      const err = document.getElementById('lobby-err');
      err.textContent = 'Connecting...';
      const res = await socketMultiplayer.joinRoom(code);
      if (!res?.ok) {
        err.textContent = res?.error || 'Could not join room.';
        return;
      }
      this.renderWaitingView();
      if (socketMultiplayer.role === 'p2') socketMultiplayer.setReady(true);
    };

    if (prefillCode && !this.autoJoined) {
      this.autoJoined = true;
      setTimeout(() => document.getElementById('rl-join-go')?.click(), 250);
    }

    document.getElementById('rl-join-back').onclick = () => {
      audioManager.playUI('back');
      socketMultiplayer.leaveRoom();
      this.closeOverlay();
      this.scene.start('MainMenuScene');
    };
  }

  renderWaitingView() {
    const meta = socketMultiplayer.roomMeta || {
      code: socketMultiplayer.roomCode,
      characterId: progressManager.getSelectedCharacter(),
      worldId: 'story',
      levelNum: 1,
      p1Connected: socketMultiplayer.role === 'p1',
      p2Connected: socketMultiplayer.role === 'p2'
    };

    const code = meta.code;
    const baseUrl = window.location.origin;
    const shareUrl = `${baseUrl}/room/${code}`;
    const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const hero = CHARACTERS[meta.characterId] || CHARACTERS.bloby;
    const bothConnected = meta.p1Connected && meta.p2Connected;
    const isP1 = socketMultiplayer.role === 'p1';
    const canStart = bothConnected && meta.p2Ready;

    this.openOverlay(`
      <div class="room-card">
        <h2>ROOM WAITING LOUNGE</h2>
        <div style="font-size:12px;color:#cbd5e1;">ROOM CODE</div>
        <div class="room-code-big">${code}</div>

        <div style="text-align:left;font-size:12px;color:#bae6fd;margin-top:6px;">Shareable Invitation Link:</div>
        <div class="room-link-row">
          <input readonly id="rl-share-url" value="${shareUrl}" />
          <button class="room-btn blue" id="rl-copy">📋 Copy Link</button>
        </div>
        <div id="rl-copy-msg" style="color:#4ade80;font-size:12px;font-weight:800;min-height:18px;"></div>
        ${
          isLocalhost
            ? `<div style="font-size:11px;color:#fde047;margin-bottom:8px;">Tip: To invite a friend on another phone over Wi-Fi, replace <code>localhost</code> with your computer's LAN IP or your Vercel/Render URL!</div>`
            : ''
        }

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0;">
          <div style="padding:10px;border-radius:12px;background:#161036;border:2px solid ${meta.p1Connected ? '#4ade80' : '#475569'};">
            <div style="font-family:Fredoka,sans-serif;font-size:14px;color:#fde047;">PLAYER 1 (Emotions)</div>
            <div style="font-size:12px;font-weight:800;color:${meta.p1Connected ? '#4ade80' : '#94a3b8'};">
              ${meta.p1Connected ? '● PLAYER 1 CONNECTED' : '○ Waiting...'}
            </div>
          </div>
          <div style="padding:10px;border-radius:12px;background:#161036;border:2px solid ${meta.p2Connected ? '#4ade80' : '#475569'};">
            <div style="font-family:Fredoka,sans-serif;font-size:14px;color:#38bdf8;">PLAYER 2 (Movement)</div>
            <div style="font-size:12px;font-weight:800;color:${meta.p2Connected ? '#4ade80' : '#94a3b8'};">
              ${meta.p2Connected ? '● PLAYER 2 CONNECTED' : '○ Waiting for Link...'}
            </div>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px;border-radius:12px;background:#161036;margin-bottom:12px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:10px;">
            <img src="/assets/characters/${hero.id}_portrait.png" alt="${hero.name}" style="width:46px;height:46px;object-fit:contain;" />
            <div style="text-align:left;">
              <div style="font-family:Fredoka,sans-serif;color:${hero.accentHex};">${hero.name} (${hero.abilityName})</div>
              <div style="font-size:12px;color:#cbd5e1;">Your Role: <b>${socketMultiplayer.role === 'p1' ? 'P1 Emotions' : 'P2 Movement'}</b></div>
            </div>
          </div>
          <select id="rl-mode-sel" class="room-btn" style="font-size:13px;" ${socketMultiplayer.role === 'p1' ? '' : 'disabled'}>
            <option value="story_1" ${meta.worldId === 'story' && meta.levelNum === 1 ? 'selected' : ''}>Story: Ch.1 Fantasy Island</option>
            <option value="story_2" ${meta.worldId === 'story' && meta.levelNum === 2 ? 'selected' : ''}>Story: Ch.2 Candy Chaos</option>
            <option value="story_3" ${meta.worldId === 'story' && meta.levelNum === 3 ? 'selected' : ''}>Story: Ch.3 Lava Volcano</option>
            <option value="story_4" ${meta.worldId === 'story' && meta.levelNum === 4 ? 'selected' : ''}>Story: Ch.4 Sleeping Forest</option>
          </select>
        </div>

        <div id="lobby-err" style="color:#fb7185;font-size:12px;min-height:16px;"></div>

        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          ${
            isP1
              ? `<button class="room-btn green" id="rl-start" ${canStart ? '' : 'disabled'}>
                  ${!bothConnected ? '⏳ Waiting for Player 2...' : !meta.p2Ready ? '⏳ Waiting for Player 2 to be ready...' : '▶ START GAME TOGETHER'}
                </button>`
              : `<button class="room-btn ${meta.p2Ready ? 'blue' : 'green'}" id="rl-ready">
                  ${meta.p2Ready ? '✔ READY — tap to un-ready' : '✋ I’M READY'}
                </button>
                <div style="width:100%;font-size:12px;color:#bae6fd;">Waiting for Player 1 to start the game…</div>`
          }
          <button class="room-btn" id="rl-leave">Leave Room</button>
        </div>
      </div>
    `);

    document.getElementById('rl-copy').onclick = async () => {
      const inp = document.getElementById('rl-share-url');
      try {
        await navigator.clipboard.writeText(inp.value);
      } catch {
        inp.select();
        document.execCommand('copy');
      }
      document.getElementById('rl-copy-msg').textContent = '✓ Room link copied! Share it with Player 2.';
    };

    document.getElementById('rl-mode-sel').onchange = (e) => {
      const [w, n] = e.target.value.split('_');
      socketMultiplayer.selectWorldLevel(w, Number(n));
    };

    const readyBtn = document.getElementById('rl-ready');
    if (readyBtn) readyBtn.onclick = () => socketMultiplayer.setReady(!meta.p2Ready);

    const startBtn = document.getElementById('rl-start');
    if (startBtn) startBtn.onclick = () => {
      if (!canStart) return;
      const [w, n] = document.getElementById('rl-mode-sel').value.split('_');
      socketMultiplayer.startGame({
        characterId: meta.characterId,
        worldId: w,
        levelNum: Number(n)
      });
    };

    document.getElementById('rl-leave').onclick = () => {
      socketMultiplayer.leaveRoom();
      this.closeOverlay();
      this.scene.start('MainMenuScene');
    };
  }
}
