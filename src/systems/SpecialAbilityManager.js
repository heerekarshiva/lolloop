import audioManager from './AudioManager.js';
import webFX from './WebFXManager.js';

/**
 * Coordinates character-specific special abilities (Super Bounce, Mega Smash,
 * Lightning Dash), cooldown state, HUD updates, and combat/puzzle shockwaves.
 */
export default class SpecialAbilityManager {
  constructor(scene, character, sceneToken) {
    this.scene = scene;
    this.character = character;
    this.sceneToken = sceneToken;
    this.lastActivatedAt = -99999;
    this.onAbilityHit = null;
  }

  getCooldownRemaining() {
    const cd = this.character.stats.abilityCooldown;
    const elapsed = this.scene.time.now - this.lastActivatedAt;
    return Math.max(0, cd - elapsed);
  }

  getCooldownProgress() {
    const cd = this.character.stats.abilityCooldown;
    return 1 - this.getCooldownRemaining() / cd;
  }

  activate() {
    if (this.character.isDead) return false;
    if (this.getCooldownRemaining() > 0) return false;

    this.lastActivatedAt = this.scene.time.now;
    audioManager.playAbility(this.character.id, this.sceneToken);

    const payload = this.character.triggerSpecialAbility((impactInfo) => {
      if (this.onAbilityHit) {
        this.onAbilityHit(impactInfo);
      }
      this.scene.events.emit('ability:impact', impactInfo);
    });

    if (this.character.id === 'grumbo') {
      webFX.triggerShellShake();
      webFX.triggerFlash('rgba(249, 115, 22, 0.25)');
    } else if (this.character.id === 'zippy') {
      webFX.triggerFlash('rgba(56, 189, 248, 0.2)');
    } else {
      webFX.triggerRipple('#c084fc', 0.5, 0.5);
    }

    this.scene.events.emit('ability:used', {
      characterId: this.character.id,
      payload
    });

    return true;
  }
}
