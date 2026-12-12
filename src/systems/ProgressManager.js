const STORAGE_KEY = 'emotion_monster_save_v1';

const DEFAULT_SAVE = {
  version: 1,
  selectedCharacter: 'bloby',
  preferredEnvironment: 'auto',
  story: {
    unlockedChapters: [1],
    completedChapters: [],
    completedMissions: {},
    storyCompleted: false
  },
  unlimited: {
    highScore: 0,
    highestStage: 1,
    bestDistance: 0,
    totalCollectibles: 0,
    runsPlayed: 0,
    achievements: []
  },
  audio: {
    master: 0.8,
    music: 0.0,
    sfx: 0.85,
    voice: 0.9,
    muted: false
  },
  settings: {
    webFx: true,
    touchControls: 'auto',
    quality: 'medium', // 'low' | 'medium' | 'high'
    sensitivity: 1.0, // 0.7 .. 1.4
    buttonScale: 1.0 // 0.8 .. 1.35
  }
};

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_SAVE));
}

function clamp(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function sanitizeSave(raw) {
  const base = cloneDefaults();
  if (!raw || typeof raw !== 'object') return base;

  if (['bloby', 'grumbo', 'zippy'].includes(raw.selectedCharacter)) {
    base.selectedCharacter = raw.selectedCharacter;
  }

  if (
    ['auto', 'fantasy_island', 'candy_world', 'lava_world', 'magical_forest'].includes(
      raw.preferredEnvironment
    )
  ) {
    base.preferredEnvironment = raw.preferredEnvironment;
  }

  if (raw.story && typeof raw.story === 'object') {
    const unlocked = Array.isArray(raw.story.unlockedChapters)
      ? raw.story.unlockedChapters.filter((n) => [1, 2, 3, 4].includes(n))
      : [1];
    base.story.unlockedChapters = Array.from(new Set([1, ...unlocked])).sort((a, b) => a - b);

    base.story.completedChapters = Array.isArray(raw.story.completedChapters)
      ? Array.from(new Set(raw.story.completedChapters.filter((n) => [1, 2, 3, 4].includes(n)))).sort(
          (a, b) => a - b
        )
      : [];

    if (raw.story.completedMissions && typeof raw.story.completedMissions === 'object') {
      base.story.completedMissions = { ...raw.story.completedMissions };
    }
    base.story.storyCompleted = Boolean(raw.story.storyCompleted);
  }

  if (raw.unlimited && typeof raw.unlimited === 'object') {
    base.unlimited.highScore = Math.max(0, Math.floor(Number(raw.unlimited.highScore) || 0));
    base.unlimited.highestStage = Math.max(1, Math.floor(Number(raw.unlimited.highestStage) || 1));
    base.unlimited.bestDistance = Math.max(0, Math.floor(Number(raw.unlimited.bestDistance) || 0));
    base.unlimited.totalCollectibles = Math.max(
      0,
      Math.floor(Number(raw.unlimited.totalCollectibles) || 0)
    );
    base.unlimited.runsPlayed = Math.max(0, Math.floor(Number(raw.unlimited.runsPlayed) || 0));
    base.unlimited.achievements = Array.isArray(raw.unlimited.achievements)
      ? Array.from(new Set(raw.unlimited.achievements.filter((s) => typeof s === 'string')))
      : [];
  }

  if (raw.audio && typeof raw.audio === 'object') {
    base.audio.master = clamp(raw.audio.master, 0, 1, base.audio.master);
    base.audio.music = clamp(raw.audio.music, 0, 1, base.audio.music);
    base.audio.sfx = clamp(raw.audio.sfx, 0, 1, base.audio.sfx);
    base.audio.voice = clamp(raw.audio.voice, 0, 1, base.audio.voice);
    base.audio.muted = Boolean(raw.audio.muted);
  }

  if (raw.settings && typeof raw.settings === 'object') {
    base.settings.webFx = raw.settings.webFx !== false;
    if (['auto', 'on', 'off'].includes(raw.settings.touchControls)) {
      base.settings.touchControls = raw.settings.touchControls;
    }
    if (['low', 'medium', 'high'].includes(raw.settings.quality)) {
      base.settings.quality = raw.settings.quality;
    }
    base.settings.sensitivity = clamp(raw.settings.sensitivity, 0.7, 1.4, 1.0);
    base.settings.buttonScale = clamp(raw.settings.buttonScale, 0.8, 1.35, 1.0);
  }

  return base;
}

class ProgressManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneDefaults();
      return sanitizeSave(JSON.parse(raw));
    } catch {
      return cloneDefaults();
    }
  }

  save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      return true;
    } catch {
      return false;
    }
  }

  getSelectedCharacter() {
    return this.data.selectedCharacter;
  }

  setSelectedCharacter(characterId) {
    if (!['bloby', 'grumbo', 'zippy'].includes(characterId)) return;
    this.data.selectedCharacter = characterId;
    this.save();
  }

  getPreferredEnvironment() {
    return this.data.preferredEnvironment;
  }

  setPreferredEnvironment(envId) {
    if (
      !['auto', 'fantasy_island', 'candy_world', 'lava_world', 'magical_forest'].includes(envId)
    ) {
      return;
    }
    this.data.preferredEnvironment = envId;
    this.save();
  }

  getAudioSettings() {
    return { ...this.data.audio };
  }

  updateAudioSettings(partial) {
    this.data.audio = sanitizeSave({ audio: { ...this.data.audio, ...partial } }).audio;
    this.save();
  }

  getSettings() {
    return { ...this.data.settings };
  }

  updateSettings(partial) {
    this.data.settings = sanitizeSave({ settings: { ...this.data.settings, ...partial } }).settings;
    this.save();
  }

  isChapterUnlocked(chapterId) {
    return this.data.story.unlockedChapters.includes(chapterId);
  }

  isChapterCompleted(chapterId) {
    return this.data.story.completedChapters.includes(chapterId);
  }

  getNextPlayableChapter() {
    for (const id of [1, 2, 3, 4]) {
      if (this.isChapterUnlocked(id) && !this.isChapterCompleted(id)) return id;
    }
    return Math.max(...this.data.story.unlockedChapters);
  }

  completeChapter(chapterId, missionIds = []) {
    if (!this.data.story.completedChapters.includes(chapterId)) {
      this.data.story.completedChapters.push(chapterId);
      this.data.story.completedChapters.sort((a, b) => a - b);
    }
    if (chapterId < 4 && !this.data.story.unlockedChapters.includes(chapterId + 1)) {
      this.data.story.unlockedChapters.push(chapterId + 1);
      this.data.story.unlockedChapters.sort((a, b) => a - b);
    }
    if (missionIds.length > 0) {
      this.data.story.completedMissions[`chapter_${chapterId}`] = Array.from(new Set(missionIds));
    }
    if (this.data.story.completedChapters.length >= 4) {
      this.data.story.storyCompleted = true;
    }
    this.save();
  }

  recordUnlimitedRun({ score, stage, distance, collectibles, achievements = [] }) {
    const u = this.data.unlimited;
    u.runsPlayed += 1;
    const isNewHigh = score > u.highScore;
    if (score > u.highScore) u.highScore = score;
    if (stage > u.highestStage) u.highestStage = stage;
    if (distance > u.bestDistance) u.bestDistance = distance;
    u.totalCollectibles += Math.max(0, collectibles);
    if (achievements.length > 0) {
      u.achievements = Array.from(new Set([...u.achievements, ...achievements]));
    }
    this.save();
    return { isNewHigh, stats: { ...u } };
  }

  resetProgress() {
    const preservedAudio = { ...this.data.audio };
    const preservedSettings = { ...this.data.settings };
    this.data = cloneDefaults();
    this.data.audio = preservedAudio;
    this.data.settings = preservedSettings;
    this.save();
  }
}

export const progressManager = new ProgressManager();
export default progressManager;
