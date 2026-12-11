/**
 * Tracks chapter missions & optional endless challenges in real time.
 */
export default class MissionManager {
  constructor(scene, objectives = []) {
    this.scene = scene;
    this.missions = objectives.map((obj) => ({
      id: obj.id,
      label: obj.label,
      target: obj.target || 1,
      current: 0,
      completed: false
    }));
  }

  increment(missionId, amount = 1) {
    const m = this.missions.find((item) => item.id === missionId);
    if (!m || m.completed) return false;
    m.current = Math.min(m.target, m.current + amount);
    if (m.current >= m.target) {
      m.completed = true;
      this.scene.events.emit('mission:completed', m);
    }
    this.scene.events.emit('mission:updated', this.missions);
    return true;
  }

  getMissions() {
    return this.missions;
  }

  getCompletedIds() {
    return this.missions.filter((m) => m.completed).map((m) => m.id);
  }

  areAllComplete() {
    return this.missions.every((m) => m.completed);
  }
}
