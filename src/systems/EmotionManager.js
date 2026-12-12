import Phaser from 'phaser';
import { EMOTIONS, EMOTION_ORDER } from '../config/gameConfig.js';
import audioManager from './AudioManager.js';
import webFX from './WebFXManager.js';

/**
 * Player 1 – Emotion Controller
 * Handles keyboard shortcuts (1-5 and Z/X/C/V/B), HUD clicks, non-interrupting
 * character expressions, emotion particles, and Web FX synchronization.
 */
export default class EmotionManager {
  constructor(scene, character, sceneToken) {
    this.scene = scene;
    this.character = character;
    this.sceneToken = sceneToken;
    this.currentEmotion = 'happy';
    this.lastChangeAt = 0;

    this.keys = scene.input.keyboard.addKeys({
      angry1: Phaser.Input.Keyboard.KeyCodes.ONE,
      happy1: Phaser.Input.Keyboard.KeyCodes.TWO,
      scared1: Phaser.Input.Keyboard.KeyCodes.THREE,
      sad1: Phaser.Input.Keyboard.KeyCodes.FOUR,
      excited1: Phaser.Input.Keyboard.KeyCodes.FIVE,
      angry2: Phaser.Input.Keyboard.KeyCodes.Z,
      happy2: Phaser.Input.Keyboard.KeyCodes.X,
      scared2: Phaser.Input.Keyboard.KeyCodes.C,
      sad2: Phaser.Input.Keyboard.KeyCodes.V,
      excited2: Phaser.Input.Keyboard.KeyCodes.B
    });

    this.applyEmotion('happy', true);
  }

  getEmotion() {
    return this.currentEmotion;
  }

  getEmotionConfig() {
    return EMOTIONS[this.currentEmotion];
  }

  setEmotion(emotionId) {
    if (this.remoteOnly) return false; // online Body Master cannot change emotions
    if (!EMOTIONS[emotionId]) return false;
    if (emotionId === this.currentEmotion) return false;

    const now = this.scene.time.now;
    if (now - this.lastChangeAt < 90) return false;
    this.lastChangeAt = now;

    this.applyEmotion(emotionId, false);
    return true;
  }

  /** Emotion chosen by the partner (online). Bypasses the local-lock and does not echo back. */
  applyRemote(emotionId) {
    if (!EMOTIONS[emotionId] || emotionId === this.currentEmotion) return false;
    this.fromRemote = true;
    this.applyEmotion(emotionId, false);
    this.fromRemote = false;
    return true;
  }

  applyEmotion(emotionId, silent) {
    this.currentEmotion = emotionId;
    const cfg = EMOTIONS[emotionId];

    if (this.character && typeof this.character.setEmotion === 'function') {
      this.character.setEmotion(emotionId);
    }

    webFX.setEmotionAura(emotionId);

    if (!silent) {
      audioManager.playEmotionVoice(this.character.id, emotionId, this.sceneToken);
      const cam = this.scene.cameras.main;
      const sx = (this.character.x - cam.scrollX) / cam.width;
      const sy = (this.character.y - cam.scrollY) / cam.height;
      webFX.triggerRipple(
        cfg.hex,
        Phaser.Math.Clamp(sx, 0.1, 0.9),
        Phaser.Math.Clamp(sy, 0.1, 0.9)
      );
    }

    this.scene.events.emit('emotion:changed', emotionId, cfg, Boolean(this.fromRemote));
  }

  update() {
    if (
      Phaser.Input.Keyboard.JustDown(this.keys.angry1) ||
      Phaser.Input.Keyboard.JustDown(this.keys.angry2)
    ) {
      this.setEmotion('angry');
    } else if (
      Phaser.Input.Keyboard.JustDown(this.keys.happy1) ||
      Phaser.Input.Keyboard.JustDown(this.keys.happy2)
    ) {
      this.setEmotion('happy');
    } else if (
      Phaser.Input.Keyboard.JustDown(this.keys.scared1) ||
      Phaser.Input.Keyboard.JustDown(this.keys.scared2)
    ) {
      this.setEmotion('scared');
    } else if (
      Phaser.Input.Keyboard.JustDown(this.keys.sad1) ||
      Phaser.Input.Keyboard.JustDown(this.keys.sad2)
    ) {
      this.setEmotion('sad');
    } else if (
      Phaser.Input.Keyboard.JustDown(this.keys.excited1) ||
      Phaser.Input.Keyboard.JustDown(this.keys.excited2)
    ) {
      this.setEmotion('excited');
    }
  }

  cycleNext() {
    const idx = EMOTION_ORDER.indexOf(this.currentEmotion);
    const next = EMOTION_ORDER[(idx + 1) % EMOTION_ORDER.length];
    this.setEmotion(next);
  }
}
