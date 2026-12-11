import progressManager from './ProgressManager.js';

/**
 * Tracks live score, distance travelled, stage, combo multiplier,
 * collectibles, completed challenges, and achievements for Unlimited Mode.
 */
export default class ScoreManager {
  constructor(scene) {
    this.scene = scene;
    this.score = 0;
    this.distance = 0;
    this.stage = 1;
    this.crystals = 0;
    this.totalPickups = 0;
    this.challengesCompleted = 0;
    this.multiplier = 1;
    this.comboTimer = 0;
    this.bestScore = progressManager.data.unlimited.highScore || 0;
    this.startX = 160;
    this.maxX = 160;
  }

  updateDistance(playerX) {
    if (playerX > this.maxX) {
      const gainedPx = playerX - this.maxX;
      this.maxX = playerX;
      const newDist = Math.floor((this.maxX - this.startX) / 14);
      if (newDist > this.distance) {
        const diff = newDist - this.distance;
        this.distance = newDist;
        this.score += diff;
      }
      const nextStage = Math.floor(this.distance / 120) + 1;
      if (nextStage > this.stage) {
        this.stage = nextStage;
        this.scene.events.emit('unlimited:stageUp', this.stage);
      }
      return gainedPx;
    }
    return 0;
  }

  addPickup(kind, basePoints) {
    this.totalPickups += 1;
    if (kind === 'crystal') this.crystals += 1;
    this.comboTimer = 4000;
    this.multiplier = Math.min(4, +(this.multiplier + 0.2).toFixed(1));
    const awarded = Math.round(basePoints * this.multiplier);
    this.score += awarded;
    if (this.score > this.bestScore) this.bestScore = this.score;
    return awarded;
  }

  addChallengeBonus(points = 250) {
    this.challengesCompleted += 1;
    this.score += Math.round(points * this.multiplier);
    if (this.score > this.bestScore) this.bestScore = this.score;
  }

  addBossBonus(points = 600) {
    this.score += Math.round(points * this.multiplier);
    if (this.score > this.bestScore) this.bestScore = this.score;
  }

  update(delta) {
    if (this.comboTimer > 0) {
      this.comboTimer -= delta;
      if (this.comboTimer <= 0) {
        this.multiplier = 1;
      }
    }
  }

  getAchievements() {
    const unlocked = [];
    if (this.distance >= 250) unlocked.push('Sky Explorer (250m)');
    if (this.stage >= 5) unlocked.push('Endless Challenger (Stage 5)');
    if (this.stage >= 10) unlocked.push('Emotion Legend (Stage 10)');
    if (this.crystals >= 25) unlocked.push('Crystal Collector (25+)');
    if (this.challengesCompleted >= 3) unlocked.push('Co-op Master (3+ Challenges)');
    return unlocked;
  }

  commitRun() {
    return progressManager.recordUnlimitedRun({
      score: this.score,
      stage: this.stage,
      distance: this.distance,
      collectibles: this.totalPickups,
      achievements: this.getAchievements()
    });
  }
}
