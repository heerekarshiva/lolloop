import BaseCharacter from './BaseCharacter.js';

/**
 * ZIPPY – The Crazy Monster
 * Cyan-blue tall oval body, asymmetric yellow horns, sneakers, Lightning Dash.
 */
export default class Zippy extends BaseCharacter {
  constructor(scene, x, y, sceneToken) {
    super(scene, x, y, 'zippy', sceneToken);
  }

  buildCharacterRig() {
    const s = this.scene;

    // One large horn + one tiny horn
    const bigHorn = s.add.triangle(-8, -31, 0, 18, 8, -4, 15, 18, 0xfacc15).setRotation(-0.15);
    const tinyHorn = s.add.triangle(12, -26, 0, 10, 4, 0, 9, 10, 0xfacc15).setRotation(0.2);

    // Long flexible arms & sneakers
    this.parts.armL = s.add.ellipse(-22, 4, 14, 7, 0x0284c7).setRotation(-0.4);
    this.parts.armR = s.add.ellipse(22, 4, 14, 7, 0x0284c7).setRotation(0.4);
    this.parts.footL = s.add.ellipse(-9, 25, 13, 8, 0x1d4ed8).setStrokeStyle(1.5, 0xffffff);
    this.parts.footR = s.add.ellipse(9, 25, 13, 8, 0x1d4ed8).setStrokeStyle(1.5, 0xffffff);

    // Tall cyan-blue oval body + lightning emblem
    const bodyOval = s.add.ellipse(0, 0, 38, 52, 0x0ea5e9).setStrokeStyle(2.5, 0x0369a1);
    const bolt = s.add.polygon(0, 14, [0, -6, 6, -6, 2, 1, 7, 1, -2, 10, 0, 2, -4, 2], 0xfde047);

    this.visual.add([
      bigHorn,
      tinyHorn,
      this.parts.footL,
      this.parts.footR,
      this.parts.armL,
      this.parts.armR,
      bodyOval,
      bolt
    ]);
  }

  triggerSpecialAbility(onImpact) {
    // Lightning Dash: electric horizontal burst with afterimages
    this.isDashing = true;
    const dir = this.facing || 1;
    this.body.setVelocity(dir * this.stats.abilityPower, -60);
    this.playSquash(1.36, 0.78, 220);

    for (let i = 0; i < 4; i++) {
      this.scene.time.delayedCall(i * 45, () => {
        if (!this.scene || !this.scene.add) return;
        const ghost = this.scene.add.ellipse(this.x, this.y, 38, 50, 0x38bdf8, 0.45).setDepth(18);
        this.scene.tweens.add({
          targets: ghost,
          alpha: 0,
          scale: 0.6,
          duration: 200,
          onComplete: () => ghost.destroy()
        });
      });
    }

    this.scene.time.delayedCall(210, () => {
      this.isDashing = false;
    });

    if (onImpact) {
      onImpact({
        characterId: 'zippy',
        type: 'lightning_dash',
        x: this.x + dir * 48,
        y: this.y,
        radius: 120
      });
    }

    return { type: 'lightning_dash' };
  }
}
