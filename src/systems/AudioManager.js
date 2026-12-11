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

  // --- Environment Ambience ---

  startAmbience(envId, sceneToken) {
    if (this.currentAmbience === envId) return;
    this.stopAmbience();
    this.currentAmbience = envId;

    this.ambienceTimer = window.setInterval(() => {
      if (!this.canPlay(sceneToken)) return;
      if (envId === 'fantasy_island') {
        if (Math.random() < 0.6) {
          this.playTone({ freq: 920 + Math.random() * 240, endFreq: 1200, type: 'sine', duration: 0.18, gain: 0.035 });
        }
      } else if (envId === 'candy_world') {
        if (Math.random() < 0.7) {
          this.playTone({ freq: 1100 + Math.random() * 480, type: 'triangle', duration: 0.14, gain: 0.03 });
        }
      } else if (envId === 'lava_world') {
        this.playTone({ freq: 58 + Math.random() * 18, endFreq: 44, type: 'triangle', duration: 0.55, gain: 0.05 });
      } else if (envId === 'magical_forest') {
        if (Math.random() < 0.65) {
          this.playTone({ freq: 720 + Math.random() * 300, endFreq: 900, type: 'sine', duration: 0.28, gain: 0.03 });
        }
      }
    }, 2400);
  }

  // --- Music Sequencer ---

  playMusic(trackName, sceneToken) {
    if (this.currentMusicTrack === trackName && this.musicTimer) return;
    this.stopMusic();
    this.currentMusicTrack = trackName;
    this.musicStep = 0;

    const themes = {
      menu: {
        tempoMs: 320,
        notes: [261.6, 329.6, 392.0, 523.3, 440.0, 392.0, 329.6, 293.7],
        bass: [130.8, 130.8, 164.8, 164.8, 146.8, 146.8, 196.0, 196.0],
        wave: 'triangle'
      },
      chapter_1: {
        tempoMs: 280,
        notes: [329.6, 392.0, 493.9, 523.3, 493.9, 392.0, 440.0, 392.0],
        bass: [164.8, 164.8, 196.0, 196.0, 146.8, 146.8, 196.0, 196.0],
        wave: 'sine'
      },
      chapter_2: {
        tempoMs: 240,
        notes: [392.0, 493.9, 587.3, 659.3, 587.3, 523.3, 493.9, 440.0],
        bass: [196.0, 196.0, 220.0, 220.0, 174.6, 174.6, 196.0, 196.0],
        wave: 'triangle'
      },
      chapter_3: {
        tempoMs: 230,
        notes: [220.0, 261.6, 293.7, 329.6, 293.7, 246.9, 220.0, 196.0],
        bass: [110.0, 110.0, 130.8, 130.8, 146.8, 146.8, 110.0, 110.0],
        wave: 'sawtooth'
      },
      chapter_4: {
        tempoMs: 290,
        notes: [293.7, 349.2, 440.0, 523.3, 440.0, 392.0, 349.2, 329.6],
        bass: [146.8, 146.8, 174.6, 174.6, 130.8, 130.8, 164.8, 164.8],
        wave: 'sine'
      },
      unlimited: {
        tempoMs: 220,
        notes: [329.6, 392.0, 440.0, 523.3, 587.3, 523.3, 440.0, 392.0],
        bass: [164.8, 164.8, 220.0, 220.0, 196.0, 196.0, 146.8, 146.8],
        wave: 'triangle'
      },
      boss: {
        tempoMs: 185,
        notes: [220.0, 233.1, 261.6, 220.0, 311.1, 293.7, 261.6, 196.0],
        bass: [110.0, 110.0, 116.5, 110.0, 146.8, 130.8, 116.5, 98.0],
        wave: 'sawtooth'
      },
      victory: {
        tempoMs: 240,
        notes: [523.3, 659.3, 784.0, 1046.5, 784.0, 659.3, 784.0, 1046.5],
        bass: [261.6, 261.6, 196.0, 196.0, 220.0, 220.0, 196.0, 261.6],
        wave: 'triangle'
      },
      gameover: {
        tempoMs: 360,
        notes: [329.6, 293.7, 261.6, 246.9, 220.0, 196.0, 174.6, 164.8],
        bass: [164.8, 146.8, 130.8, 123.5, 110.0, 98.0, 87.3, 82.4],
        wave: 'sine'
      }
    };

    const theme = themes[trackName] || themes.menu;

    this.musicTimer = window.setInterval(() => {
      if (!this.canPlay(sceneToken)) return;
      const idx = this.musicStep % theme.notes.length;
      const lead = theme.notes[idx];
      const bass = theme.bass[idx];
      this.playTone({
        freq: lead,
        type: theme.wave,
        duration: (theme.tempoMs / 1000) * 0.82,
        gain: trackName === 'boss' ? 0.14 : 0.16,
        channel: 'music',
        isBoss: trackName === 'boss'
      });
      if (idx % 2 === 0) {
        this.playTone({
          freq: bass,
          type: 'sine',
          duration: (theme.tempoMs / 1000) * 1.4,
          gain: 0.18,
          channel: 'music',
          isBoss: trackName === 'boss'
        });
      }
      this.musicStep += 1;
    }, theme.tempoMs);
  }
}

export const audioManager = new AudioManager();
export default audioManager;
