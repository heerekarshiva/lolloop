import { EMOTIONS } from '../config/gameConfig.js';
import progressManager from './ProgressManager.js';

/**
 * WebFXManager adds reactive DOM/CSS special effects in the browser shell:
 * - Emotion aura glow around the game viewport
 * - Expanding radial ripples on emotion shifts & abilities
 * - Screen flash & shell micro-shake on Mega Smash / Boss Hits
 */
class WebFXManager {
  constructor() {
    this.overlay = null;
    this.shell = null;
    this.lastEffectTime = 0;
  }

  ensureElements() {
    if (!this.overlay) this.overlay = document.getElementById('web-fx-overlay');
    if (!this.shell) this.shell = document.getElementById('game-container');
  }

  isEnabled() {
    return progressManager.getSettings().webFx !== false;
  }

  setEmotionAura(emotionId) {
    if (!EMOTIONS[emotionId]) return;
    document.body.setAttribute('data-emotion', emotionId);
  }

  triggerRipple(colorHex = '#a855f7', xNorm = 0.5, yNorm = 0.5) {
    if (!this.isEnabled()) return;
    this.ensureElements();
    if (!this.overlay) return;

    const now = performance.now();
    if (now - this.lastEffectTime < 80) return;
    this.lastEffectTime = now;

    const ripple = document.createElement('div');
    ripple.className = 'web-fx-ripple';
    ripple.style.color = colorHex;
    ripple.style.left = `${Math.round(xNorm * 100)}%`;
    ripple.style.top = `${Math.round(yNorm * 100)}%`;
    this.overlay.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 750);
  }

  triggerFlash(colorCss = 'rgba(255,255,255,0.28)') {
    if (!this.isEnabled()) return;
    this.ensureElements();
    if (!this.overlay) return;

    const flash = document.createElement('div');
    flash.className = 'web-fx-flash';
    flash.style.background = `radial-gradient(circle at center, ${colorCss}, transparent 75%)`;
    this.overlay.appendChild(flash);
    window.setTimeout(() => flash.remove(), 420);
  }

  triggerShellShake() {
    if (!this.isEnabled()) return;
    this.ensureElements();
    if (!this.shell) return;

    this.shell.classList.remove('web-fx-shake');
    void this.shell.offsetWidth;
    this.shell.classList.add('web-fx-shake');
  }
}

export const webFX = new WebFXManager();
export default webFX;
