import progressManager from './ProgressManager.js';

/**
 * Centralized AudioManager using Web Audio API synthesis for zero-dependency,
 * Vercel-safe, expressive character voices, emotion cues, environment ambience,
 * and dynamic music tracks, while enforcing strict anti-overlap & cleanup rules.
 */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.voiceGain = null;

    this.unlocked = false;
    this.paused = false;

    this.currentMusicTrack = null;
    this.musicTimer = null;
    this.musicStep = 0;

    this.currentAmbience = null;
    this.ambienceTimer = null;

    this.activeSceneToken = null;
    this.bossNodes = new Set();
    this.activeVoiceNodes = new Set();
    this.allPlayingNodes = new Set();

    // Debounce timestamps (ms) to prevent duplicate/overlapping SFX
    this.lastJumpAt = 0;
    this.lastLandAt = 0;
    this.lastStepAt = 0;
    this.lastVoiceAt = 0;
    this.lastAbilityAt = 0;
    this.lastPickupAt = 0;

    this.settings = progressManager.getAudioSettings();
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.voiceGain = this.ctx.createGain();

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.voiceGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.applyVolumes();
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  applyVolumes() {
    this.settings = progressManager.getAudioSettings();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.master;
    this.masterGain.gain.setTargetAtTime(master, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.settings.music * 0.42, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx * 0.75, now, 0.03);
    this.voiceGain.gain.setTargetAtTime(this.settings.voice * 0.85, now, 0.03);
  }

  updateSettings(partial) {
    progressManager.updateAudioSettings(partial);
    this.applyVolumes();
  }

  setSceneToken(token) {
    this.activeSceneToken = token;
  }

  canPlay(sceneToken) {
    if (!this.unlocked) return false;
    if (this.paused) return false;
    if (this.settings.muted) return false;
    if (sceneToken && this.activeSceneToken && sceneToken !== this.activeSceneToken) return false;
    return Boolean(this.ensureContext());
  }

  trackNode(node, isVoice = false, isBoss = false) {
    this.allPlayingNodes.add(node);
    if (isVoice) this.activeVoiceNodes.add(node);
    if (isBoss) this.bossNodes.add(node);
    node.onended = () => {
      this.allPlayingNodes.delete(node);
      this.activeVoiceNodes.delete(node);
      this.bossNodes.delete(node);
    };
  }

  stopVoiceNodes() {
    for (const node of this.activeVoiceNodes) {
      try {
        node.stop();
      } catch {}
    }
    this.activeVoiceNodes.clear();
  }

  stopBossAudio() {
    for (const node of this.bossNodes) {
      try {
        node.stop();
      } catch {}
    }
    this.bossNodes.clear();
  }

  stopAmbience() {
    if (this.ambienceTimer) {
      window.clearInterval(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    this.currentAmbience = null;
  }

  stopMusic() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.currentMusicTrack = null;
  }

  stopAll() {
    this.stopMusic();
    this.stopAmbience();
    this.stopBossAudio();
    this.stopVoiceNodes();
    for (const node of this.allPlayingNodes) {
      try {
        node.stop();
      } catch {}
    }
    this.allPlayingNodes.clear();
  }

  pauseAll() {
    this.paused = true;
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resumeAll() {
    this.paused = false;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  playTone({
    freq = 440,
    endFreq = null,
    type = 'sine',
    duration = 0.16,
    gain = 0.2,
    delay = 0,
    channel = 'sfx',
    isVoice = false,
    isBoss = false
  }) {
    if (!this.ctx || this.paused || this.settings.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
    }

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.025, duration * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    const target =
      channel === 'music' ? this.musicGain : channel === 'voice' ? this.voiceGain : this.sfxGain;
    osc.connect(g);
    g.connect(target);

    this.trackNode(osc, isVoice, isBoss);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  playNoiseBurst({ duration = 0.12, gain = 0.15, filterFreq = 800, isBoss = false }) {
    if (!this.ctx || this.paused || this.settings.muted) return;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;

    const g = this.ctx.createGain();
    const t0 = this.ctx.currentTime;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);

    this.trackNode(src, false, isBoss);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  // --- Character-Specific Movement & Action SFX ---

  playJump(characterId, sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    const now = performance.now();
    if (now - this.lastJumpAt < 140) return;
    this.lastJumpAt = now;

    if (characterId === 'bloby') {
      // Cute jelly boing
      this.playTone({ freq: 290, endFreq: 690, type: 'sine', duration: 0.2, gain: 0.26 });
      this.playTone({ freq: 440, endFreq: 860, type: 'triangle', duration: 0.12, gain: 0.14, delay: 0.04 });
    } else if (characterId === 'grumbo') {
      // Heavy grunt + spring thump
      this.playTone({ freq: 140, endFreq: 240, type: 'sawtooth', duration: 0.18, gain: 0.18 });
      this.playTone({ freq: 110, endFreq: 85, type: 'triangle', duration: 0.14, gain: 0.22 });
    } else {
      // Zippy electric hop
      this.playTone({ freq: 480, endFreq: 1080, type: 'triangle', duration: 0.14, gain: 0.2 });
      this.playTone({ freq: 720, endFreq: 1320, type: 'sine', duration: 0.1, gain: 0.12, delay: 0.02 });
    }
  }

  playLand(characterId, impactSpeed = 200, sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    if (impactSpeed < 160) return;
    const now = performance.now();
    if (now - this.lastLandAt < 190) return;
    this.lastLandAt = now;

    if (characterId === 'bloby') {
      // Elastic jelly squish-bounce
      this.playTone({ freq: 340, endFreq: 190, type: 'sine', duration: 0.13, gain: 0.18 });
      this.playTone({ freq: 210, endFreq: 310, type: 'sine', duration: 0.1, gain: 0.12, delay: 0.05 });
    } else if (characterId === 'grumbo') {
      // Heavy seismic landing
      this.playTone({ freq: 95, endFreq: 48, type: 'triangle', duration: 0.2, gain: 0.34 });
      this.playNoiseBurst({ duration: 0.12, gain: 0.22, filterFreq: 340 });
    } else {
      // Light brisk tap
      this.playTone({ freq: 260, endFreq: 170, type: 'triangle', duration: 0.08, gain: 0.14 });
    }
  }

  playFootstep(characterId, sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    const now = performance.now();
    const minGap = characterId === 'zippy' ? 160 : characterId === 'grumbo' ? 280 : 220;
    if (now - this.lastStepAt < minGap) return;
    this.lastStepAt = now;

    if (characterId === 'bloby') {
      this.playTone({ freq: 260, endFreq: 310, type: 'sine', duration: 0.055, gain: 0.06 });
    } else if (characterId === 'grumbo') {
      this.playTone({ freq: 90, endFreq: 60, type: 'triangle', duration: 0.08, gain: 0.13 });
    } else {
      this.playTone({ freq: 420, endFreq: 520, type: 'sine', duration: 0.045, gain: 0.05 });
    }
  }

  playAbility(characterId, sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    const now = performance.now();
    if (now - this.lastAbilityAt < 250) return;
    this.lastAbilityAt = now;

    if (characterId === 'bloby') {
      // Super Bounce harmonic spring
      this.playTone({ freq: 240, endFreq: 980, type: 'sine', duration: 0.3, gain: 0.28 });
      this.playTone({ freq: 480, endFreq: 1280, type: 'triangle', duration: 0.22, gain: 0.16, delay: 0.06 });
    } else if (characterId === 'grumbo') {
      // Mega Smash shockwave
      this.playTone({ freq: 130, endFreq: 42, type: 'sawtooth', duration: 0.34, gain: 0.3 });
      this.playNoiseBurst({ duration: 0.26, gain: 0.32, filterFreq: 480 });
    } else {
      // Lightning Dash crackle
      this.playTone({ freq: 980, endFreq: 380, type: 'sawtooth', duration: 0.18, gain: 0.2 });
      this.playTone({ freq: 1420, endFreq: 740, type: 'square', duration: 0.14, gain: 0.1, delay: 0.03 });
      this.playNoiseBurst({ duration: 0.14, gain: 0.16, filterFreq: 2600 });
    }
  }

  // --- Character-Specific 5 Emotion Voice Reactions ---

  playEmotionVoice(characterId, emotionId, sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    const now = performance.now();
    if (now - this.lastVoiceAt < 230) return;
    this.lastVoiceAt = now;

    // Prevent overlapping voice lines
    this.stopVoiceNodes();

    const pitchScale = characterId === 'bloby' ? 1.28 : characterId === 'grumbo' ? 0.62 : 1.48;
    const voiceType = characterId === 'bloby' ? 'sine' : characterId === 'grumbo' ? 'sawtooth' : 'triangle';

    switch (emotionId) {
      case 'happy':
        this.playTone({
          freq: 360 * pitchScale,
          endFreq: 520 * pitchScale,
          type: voiceType,
          duration: 0.13,
          gain: 0.22,
          channel: 'voice',
          isVoice: true
        });
        this.playTone({
          freq: 540 * pitchScale,
          endFreq: 740 * pitchScale,
          type: voiceType,
          duration: 0.16,
          gain: 0.22,
          delay: 0.1,
          channel: 'voice',
          isVoice: true
        });
        break;
      case 'angry':
        this.playTone({
          freq: 220 * pitchScale,
          endFreq: 145 * pitchScale,
          type: 'sawtooth',
          duration: 0.22,
          gain: 0.22,
          channel: 'voice',
          isVoice: true
        });
        this.playTone({
          freq: 190 * pitchScale,
          endFreq: 130 * pitchScale,
          type: 'square',
          duration: 0.16,
          gain: 0.12,
          delay: 0.08,
          channel: 'voice',
          isVoice: true
        });
        break;
      case 'scared':
        this.playTone({
          freq: 460 * pitchScale,
          endFreq: 690 * pitchScale,
          type: voiceType,
          duration: 0.11,
          gain: 0.2,
          channel: 'voice',
          isVoice: true
        });
        this.playTone({
          freq: 640 * pitchScale,
          endFreq: 430 * pitchScale,
          type: voiceType,
          duration: 0.14,
          gain: 0.18,
          delay: 0.1,
          channel: 'voice',
          isVoice: true
        });
        break;
      case 'sad':
        this.playTone({
          freq: 390 * pitchScale,
          endFreq: 250 * pitchScale,
          type: 'sine',
          duration: 0.24,
          gain: 0.2,
          channel: 'voice',
          isVoice: true
        });
        this.playTone({
          freq: 260 * pitchScale,
          endFreq: 195 * pitchScale,
          type: 'sine',
          duration: 0.24,
          gain: 0.16,
          delay: 0.16,
          channel: 'voice',
          isVoice: true
        });
        break;
      case 'excited':
        [0, 0.08, 0.16].forEach((delay, idx) => {
          this.playTone({
            freq: (420 + idx * 140) * pitchScale,
            endFreq: (560 + idx * 160) * pitchScale,
            type: voiceType,
            duration: 0.11,
            gain: 0.2,
            delay,
            channel: 'voice',
            isVoice: true
          });
        });
        break;
      default:
        break;
    }
  }

  // --- Gameplay & UI SFX ---

  playCollectible(kind = 'crystal', sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    const now = performance.now();
    if (now - this.lastPickupAt < 50) return;
    this.lastPickupAt = now;

    if (kind === 'star' || kind === 'fragment') {
      [523, 659, 784, 1046].forEach((f, i) =>
        this.playTone({ freq: f, type: 'triangle', duration: 0.18, gain: 0.18, delay: i * 0.06 })
      );
    } else if (kind === 'token') {
      this.playTone({ freq: 587, endFreq: 1174, type: 'sine', duration: 0.2, gain: 0.2 });
    } else {
      this.playTone({ freq: 680, endFreq: 980, type: 'sine', duration: 0.12, gain: 0.16 });
      this.playTone({ freq: 980, endFreq: 1320, type: 'triangle', duration: 0.1, gain: 0.1, delay: 0.04 });
    }
  }

  playSwitch(sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    this.playTone({ freq: 440, endFreq: 880, type: 'triangle', duration: 0.16, gain: 0.2 });
  }

  playCheckpoint(sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    [440, 554, 659, 880].forEach((f, i) =>
      this.playTone({ freq: f, type: 'sine', duration: 0.18, gain: 0.18, delay: i * 0.07 })
    );
  }

  playHurt(characterId, sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    const base = characterId === 'grumbo' ? 140 : 280;
    this.playTone({ freq: base, endFreq: base * 0.45, type: 'sawtooth', duration: 0.25, gain: 0.25 });
    this.playNoiseBurst({ duration: 0.14, gain: 0.18, filterFreq: 900 });
  }

  playBossAttack(sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    this.playTone({
      freq: 170,
      endFreq: 75,
      type: 'sawtooth',
      duration: 0.28,
      gain: 0.22,
      isBoss: true
    });
  }

  playBossHit(sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    this.playTone({
      freq: 220,
      endFreq: 95,
      type: 'square',
      duration: 0.2,
      gain: 0.24,
      isBoss: true
    });
    this.playNoiseBurst({ duration: 0.16, gain: 0.2, filterFreq: 1100, isBoss: true });
  }

  playBossDefeated(sceneToken) {
    if (!this.canPlay(sceneToken)) return;
    this.stopBossAudio();
    [392, 523, 659, 784, 1046].forEach((f, i) =>
      this.playTone({ freq: f, type: 'triangle', duration: 0.28, gain: 0.22, delay: i * 0.09 })
    );
  }

  playUI(type = 'click') {
    if (!this.canPlay()) return;
    if (type === 'hover') {
      this.playTone({ freq: 520, endFreq: 600, type: 'sine', duration: 0.05, gain: 0.07 });
    } else if (type === 'back') {
      this.playTone({ freq: 440, endFreq: 300, type: 'triangle', duration: 0.1, gain: 0.13 });
    } else {
      this.playTone({ freq: 520, endFreq: 760, type: 'triangle', duration: 0.09, gain: 0.15 });
    }
  }

  // --- Environment Ambience (Event-driven only; no unwanted continuous loops) ---

  startAmbience(envId) {
    this.stopAmbience();
    this.currentAmbience = envId;
  }

  // --- Music Management (No unwanted repetitive synth loops; fanfare cues only) ---

  playMusic(trackName, sceneToken) {
    if (this.currentMusicTrack === trackName) return;
    this.stopMusic();
    this.currentMusicTrack = trackName;

    if (!this.canPlay(sceneToken)) return;
    if (trackName === 'victory') {
      [523.3, 659.3, 784.0, 1046.5].forEach((f, idx) =>
        this.playTone({ freq: f, type: 'triangle', duration: 0.22, gain: 0.16, delay: idx * 0.09, channel: 'music' })
      );
    } else if (trackName === 'gameover') {
      [329.6, 293.7, 246.9, 196.0].forEach((f, idx) =>
        this.playTone({ freq: f, type: 'sine', duration: 0.24, gain: 0.14, delay: idx * 0.12, channel: 'music' })
      );
    }
  }
}

export const audioManager = new AudioManager();
export default audioManager;
