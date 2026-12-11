/**
 * Progressive Difficulty scaling for Unlimited Adventure Mode.
 * Ensures gaps and heights always stay within playable physics limits.
 */
export default class DifficultyManager {
  constructor() {
    this.stage = 1;
  }

  setStage(stage) {
    this.stage = Math.max(1, Math.floor(stage));
  }

  getTierInfo(stage = this.stage) {
    if (stage <= 5) return { label: 'Easy', color: '#4ade80' };
    if (stage <= 10) return { label: 'Normal', color: '#38bdf8' };
    if (stage <= 20) return { label: 'Challenging', color: '#facc15' };
    if (stage <= 30) return { label: 'Hard', color: '#fb923c' };
    if (stage <= 50) return { label: 'Expert', color: '#f43f5e' };
    return { label: 'Endless Master', color: '#c084fc' };
  }

  getParams(stage = this.stage) {
    const t = Math.min(1, (stage - 1) / 55);
    return {
      stage,
      tier: this.getTierInfo(stage),
      minGapX: Math.round(70 + t * 38),
      maxGapX: Math.round(105 + t * 42), // Capped <= 147px so Grumbo can always clear!
      minWidth: Math.round(175 - t * 55),
      maxWidth: Math.round(270 - t * 65),
      movingChance: stage < 4 ? 0.1 : Math.min(0.42, 0.14 + t * 0.3),
      hazardChance: stage < 3 ? 0.12 : Math.min(0.5, 0.18 + t * 0.34),
      puzzleChance: stage < 2 ? 0.15 : Math.min(0.45, 0.2 + t * 0.25),
      hazardSpeed: 1.1 + t * 1.4,
      maxStepUp: 76
    };
  }
}
