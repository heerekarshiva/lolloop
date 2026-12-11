import BaseCharacter from './BaseCharacter.js';

/**
 * BLOBY – The Cute Monster
 * Purple jelly-like round body, small curved horns, elastic bounce, Super Bounce.
 */
export default class Bloby extends BaseCharacter {
  constructor(scene, x, y, sceneToken) {
    super(scene, x, y, 'bloby', sceneToken);
  }

  buildCharacterRig() {
    const s = this.scene;

    // Small curved horns
    const hornL = s.add.triangle(-14, -25, 0, 12, 8, 0, 12, 12, 0xf97316).setRotation(-0.2);
    const hornR = s.add.triangle(14, -25, 0, 12, 4, 0, 12, 12, 0xf97316).setRotation(0.2);

    // Tiny arms & short legs
    this.parts.armL = s.add.ellipse(-25, 2, 12, 9, 0x7c3aed).setRotation(-0.3);
    this.parts.armR = s.add.ellipse(25, 2, 12, 9, 0x7c3aed).setRotation(0.3);
    this.parts.footL = s.add.ellipse(-10, 22, 12, 9, 0x5b21b6);
    this.parts.footR = s.add.ellipse(10, 22, 12, 9, 0x5b21b6);

    // Round purple jelly body + glossy highlight
    const bodyOrb = s.add.circle(0, 0, 24, 0x8b5cf6).setStrokeStyle(2.5, 0x4c1d95);
    const highlight = s.add.ellipse(-8, -14, 12, 6, 0xe9d5ff, 0.55).setRotation(-0.4);

    this.visual.add([
      hornL,
      hornR,
      this.parts.footL,
      this.parts.footR,
      this.parts.armL,
      this.parts.armR,
      bodyOrb,
      highlight
    ]);
  }

  triggerSpecialAbility(onImpact) {
    // Super Bounce: elastic mega-launch + jelly ring shockwave
    this.body.setVelocityY(-this.stats.abilityPower);
    this.playSquash(0.68, 1.48, 260);
    this.spawnDust(0xc084fc, 12);

    const ring = this.scene.add.circle(this.x, this.y + 18, 14, 0xc084fc, 0.45).setDepth(25);
    this.scene.tweens.add({
      targets: ring,
      scale: 4.5,
      alpha: 0,
      duration: 380,
      onComplete: () => ring.destroy()
    });

    if (onImpact) {
      onImpact({
        characterId: 'bloby',
        type: 'super_bounce',
        x: this.x,
        y: this.y,
        radius: 110
      });
    }

    return { type: 'super_bounce' };
  }
}
