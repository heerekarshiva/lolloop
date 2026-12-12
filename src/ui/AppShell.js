import progressManager from '../systems/ProgressManager.js';
import audioManager from '../systems/AudioManager.js';
import fullscreenManager from '../systems/FullscreenManager.js';

/**
 * DOM layer on top of the Phaser canvas: Settings, How to Play, About/Contact, toasts,
 * fullscreen + landscape handling for phones/tablets. Real links (mailto:) only work in the DOM.
 */
const CONTACT_EMAIL = 'shivaheerekar7@gmail.com';

class AppShell {
  constructor() {
    this.panel = null;
    this.fsPrompt = null;
    this.isTouch = false;
    this.inGameplay = false;
    this.lastEscHandler = null;
  }

  init(game) {
    this.game = game;
    this.isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    document.body.classList.toggle('touch', this.isTouch);

    this.root = document.createElement('div');
    this.root.id = 'app-shell';
    this.root.innerHTML = `
      <button id="fs-btn" class="shell-icon" aria-label="Toggle fullscreen" title="Fullscreen">⛶</button>
      <div id="rotate-hint"><div><div class="rot-ico">📱↻</div><b>Rotate your phone</b><br>Emotion Monster plays best in landscape</div></div>
      <div id="shell-toast" role="status"></div>
      <div id="shell-panel" class="shell-overlay"></div>
      <div id="fs-prompt" class="shell-overlay"></div>`;
    document.body.appendChild(this.root);

    this.fsBtn = document.getElementById('fs-btn');
    this.fsBtn.addEventListener('click', () => this.toggleFullscreen());
    this.syncFsButton();

    const onFs = () => {
      this.syncFsButton();
      // Resize only — never restart scenes or touch the network session.
      setTimeout(() => this.game?.scale?.refresh(), 60);
      setTimeout(() => this.game?.scale?.refresh(), 350);
    };
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    window.addEventListener('orientationchange', onFs);
    window.addEventListener('resize', () => this.game?.scale?.refresh());

    // Stop browser gestures during play: pinch-zoom, double-tap zoom, pull-to-refresh, scroll
    const block = (e) => {
      if (this.panelOpen()) return;
      if (e.touches && e.touches.length > 1) e.preventDefault();
    };
    document.addEventListener('touchmove', (e) => {
      if (!this.panelOpen()) e.preventDefault();
    }, { passive: false });
    document.addEventListener('touchstart', block, { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('contextmenu', (e) => {
      if (!e.target.closest?.('input,textarea')) e.preventDefault();
    });

    this.applySettings();
  }

  panelOpen() {
    return Boolean(this.panel);
  }

  /* ---------- settings ---------- */
  applySettings() {
    const s = progressManager.getSettings();
    document.body.classList.remove('q-low', 'q-medium', 'q-high');
    document.body.classList.add(`q-${s.quality || 'medium'}`);
    document.body.classList.toggle('no-webfx', s.webFx === false);
  }

  /* ---------- fullscreen ---------- */
  fsSupported() {
    return fullscreenManager.isSupported();
  }

  syncFsButton() {
    if (!this.fsBtn) return;
    const on = fullscreenManager.isFullscreen();
    this.fsBtn.textContent = on ? '🡼' : '⛶';
    this.fsBtn.title = on ? 'Exit fullscreen' : 'Enter fullscreen';
    this.fsBtn.style.display = this.fsSupported() ? '' : 'none';
    document.body.classList.toggle('is-fullscreen', on);
  }

  async toggleFullscreen() {
    if (!this.fsSupported()) {
      this.toast('Fullscreen isn’t available in this browser. On iPhone: Share → Add to Home Screen.');
      return;
    }
    const res = await fullscreenManager.toggle();
    if (res && res.ok === false) this.toast(res.reason || 'Fullscreen was blocked by the browser.');
    this.syncFsButton();
  }

  /**
   * Called when a gameplay scene starts. On phones/tablets we can only *offer* fullscreen —
   * browsers require a tap — so show a big ENTER FULLSCREEN button (skippable).
   */
  onGameplayStart() {
    this.inGameplay = true;
    document.body.classList.add('gameplay');
    if (!this.isTouch || fullscreenManager.isFullscreen() || this.fsDismissed) return;

    const el = document.getElementById('fs-prompt');
    if (!this.fsSupported()) {
      // iPhone Safari: no Fullscreen API for pages. Landscape + hidden chrome via Add to Home Screen.
      if (!this.iosTipShown && !window.navigator.standalone) {
        this.iosTipShown = true;
        this.toast('Tip: Share → “Add to Home Screen” for a true fullscreen game. Rotate to landscape!', 5200);
      }
      return;
    }
    el.innerHTML = `
      <div class="shell-card fs-card">
        <h2>Ready to play?</h2>
        <p>Go fullscreen for the best experience. Landscape works best.</p>
        <button class="shell-btn green big" id="fs-go">⛶ ENTER FULLSCREEN</button>
        <button class="shell-btn ghost" id="fs-skip">Play without fullscreen</button>
      </div>`;
    el.classList.add('open');
    document.getElementById('fs-go').onclick = async () => {
      await this.toggleFullscreen();
      el.classList.remove('open');
      this.fsDismissed = true;
    };
    document.getElementById('fs-skip').onclick = () => {
      el.classList.remove('open');
      this.fsDismissed = true;
    };
  }

  onGameplayEnd() {
    this.inGameplay = false;
    document.body.classList.remove('gameplay');
    document.getElementById('fs-prompt')?.classList.remove('open');
  }

  /* ---------- toasts ---------- */
  toast(msg, ms = 2600) {
    const t = document.getElementById('shell-toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  /* ---------- panels ---------- */
  open(html, onClose) {
    this.close();
    const el = document.getElementById('shell-panel');
    el.innerHTML = `<div class="shell-card">${html}</div>`;
    el.classList.add('open');
    this.panel = el;
    this.onClose = onClose;
    el.addEventListener('pointerdown', (e) => {
      if (e.target === el) this.close();
    });
    el.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => this.close()));
    this.lastEscHandler = (e) => e.key === 'Escape' && this.close();
    window.addEventListener('keydown', this.lastEscHandler);
    return el;
  }

  close() {
    if (!this.panel) return;
    this.panel.classList.remove('open');
    this.panel.innerHTML = '';
    this.panel = null;
    window.removeEventListener('keydown', this.lastEscHandler);
    const cb = this.onClose;
    this.onClose = null;
    if (cb) cb();
  }

  openSettings(onClose) {
    const a = progressManager.getAudioSettings();
    const s = progressManager.getSettings();
    const pct = (v) => Math.round(v * 100);
    const el = this.open(
      `<h2>⚙ Settings</h2>
       <div class="set-grid">
         <label class="set-row"><span>🔊 Sound effects</span>
           <input type="checkbox" id="st-sfx" ${!a.muted && a.sfx > 0 ? 'checked' : ''}></label>
         <label class="set-row"><span>🎵 Music</span>
           <input type="checkbox" id="st-music" ${!a.muted && a.music > 0 ? 'checked' : ''}></label>
         <label class="set-row col"><span>Master volume <b id="v-master">${pct(a.master)}%</b></span>
           <input type="range" id="st-master" min="0" max="1" step="0.05" value="${a.master}"></label>
         <label class="set-row col"><span>Graphics quality</span>
           <select id="st-qual">
             <option value="low" ${s.quality === 'low' ? 'selected' : ''}>Low — best for older phones</option>
             <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>Medium — balanced</option>
             <option value="high" ${s.quality === 'high' ? 'selected' : ''}>High — all the sparkles</option>
           </select></label>
         <label class="set-row col"><span>Control sensitivity <b id="v-sens">${s.sensitivity.toFixed(2)}×</b></span>
           <input type="range" id="st-sens" min="0.7" max="1.4" step="0.05" value="${s.sensitivity}"></label>
         <label class="set-row col"><span>Touch button size <b id="v-btn">${pct(s.buttonScale)}%</b></span>
           <input type="range" id="st-btn" min="0.8" max="1.35" step="0.05" value="${s.buttonScale}"></label>
         <label class="set-row"><span>✨ Screen effects</span>
           <input type="checkbox" id="st-fx" ${s.webFx !== false ? 'checked' : ''}></label>
         <div class="set-row"><span>⛶ Fullscreen</span>
           <button class="shell-btn blue" id="st-fs">${fullscreenManager.isFullscreen() ? 'Exit' : 'Enter'}</button></div>
       </div>
       <div class="shell-actions"><button class="shell-btn green" data-close>Done</button></div>`,
      onClose
    );
    const q = (id) => el.querySelector(id);
    q('#st-sfx').onchange = (e) => audioManager.updateSettings({ sfx: e.target.checked ? 0.85 : 0, muted: false });
    q('#st-music').onchange = (e) => audioManager.updateSettings({ music: e.target.checked ? 0.6 : 0, muted: false });
    q('#st-master').oninput = (e) => {
      audioManager.updateSettings({ master: Number(e.target.value), muted: false });
      q('#v-master').textContent = `${pct(Number(e.target.value))}%`;
    };
    q('#st-qual').onchange = (e) => {
      progressManager.updateSettings({ quality: e.target.value });
      this.applySettings();
      window.dispatchEvent(new CustomEvent('em:settings'));
    };
    q('#st-sens').oninput = (e) => {
      progressManager.updateSettings({ sensitivity: Number(e.target.value) });
      q('#v-sens').textContent = `${Number(e.target.value).toFixed(2)}×`;
    };
    q('#st-btn').oninput = (e) => {
      progressManager.updateSettings({ buttonScale: Number(e.target.value) });
      q('#v-btn').textContent = `${pct(Number(e.target.value))}%`;
      window.dispatchEvent(new CustomEvent('em:settings'));
    };
    q('#st-fx').onchange = (e) => {
      progressManager.updateSettings({ webFx: e.target.checked });
      this.applySettings();
    };
    q('#st-fs').onclick = async () => {
      await this.toggleFullscreen();
      q('#st-fs').textContent = fullscreenManager.isFullscreen() ? 'Exit' : 'Enter';
    };
  }

  openHowToPlay(onClose) {
    this.open(
      `<h2>🎮 How to Play</h2>
       <p class="lead">Two brains, one monster, zero coordination.</p>
       <div class="how">
         <div><b>Player 1 — Emotion Master</b><br>Change the monster’s emotion: <kbd>1</kbd>–<kbd>5</kbd> or <kbd>Z X C V B</kbd>, or tap the emotion buttons.
         Angry smashes, Happy bounces, Scared sneaks, Sad slows time, Excited dashes.</div>
         <div><b>Player 2 — Body Master</b><br>Move with <kbd>←</kbd><kbd>→</kbd> / <kbd>A</kbd><kbd>D</kbd>, jump with <kbd>Space</kbd> / <kbd>W</kbd>,
         use the special ability with <kbd>Shift</kbd> / <kbd>E</kbd>. On phones use the on-screen pad.</div>
         <div><b>Online co-op</b><br>One player creates a room and shares the link. The friend opens it, taps Ready, and the game starts.
         Player 1 controls the emotions, Player 2 controls the body — on <i>one shared monster</i>.</div>
         <div><b>Goal</b><br>Collect Emotion Crystals, beat the bosses and take down the Skibidi Chaos Lord.
         <kbd>Esc</kbd> / <kbd>P</kbd> pauses.</div>
       </div>
       <div class="shell-actions"><button class="shell-btn green" data-close>Got it!</button></div>`,
      onClose
    );
  }

  openAbout(onClose) {
    this.open(
      `<h2>★ About</h2>
       <div class="about">
         <p><b>EMOTION MONSTER</b> — welcome to the <b>CRINGEVERSE</b>.</p>
         <p>The Skibidi Chaos Lord stole the five Emotion Crystals and brain-rotted the universe.
         Trees speak nonsense, candy mountains dance, and gravity sometimes behaves like it has no Wi-Fi.
         Bloby, Grumbo and Zippy must save the day — with two players sharing one monster.</p>
         <p class="tag">Created with chaos and creativity.</p>
         <p>Contact: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>
       </div>
       <div class="shell-actions"><button class="shell-btn green" data-close>Close</button></div>`,
      onClose
    );
  }
}

export const appShell = new AppShell();
export default appShell;
