import BaseCharacter from './BaseCharacter.js';

/**
 * GRUMBO – The Power Monster
 * Red-orange muscular body, thick horns, big fists, Mega Smash ground slam.
 */
export default class Grumbo extends BaseCharacter {
  constructor(scene, x, y, sceneToken) {
    super(scene, x, y, 'grumbo', sceneToken);
    this.body.setSize(52, 58);
    this.body.setOffset(-26, -29);
  }

  buildCharacterRig() {
    const s = this.scene;

    // Curved ivory horns
    const hornL = s.add.triangle(-16, -26, 0, 14, 6, -2, 13, 14, 0xfef3c7).setRotation(-0.25);
    const hornR = s.add.triangle(16, -26, 0, 14, 7, -2, 13, 14, 0xfef3c7).setRotation(0.25);

    // Big muscular arms & small feet
    this.parts.armL = s.add.circle(-27, 4, 11, 0xdc2626).setStrokeStyle(2, 0x7f1d1d);
    this.parts.armR = s.add.circle(27, 4, 11, 0xdc2626).setStrokeStyle(2, 0x7f1d1d);
    this.parts.footL = s.add.ellipse(-11, 23, 13, 8, 0x991b1b);
    this.parts.footR = s.add.ellipse(11, 23, 13, 8, 0x991b1b);

    // Muscular red-orange torso + warm belly patch
    const torso = s.add.ellipse(0, 0, 52, 50, 0xef4444).setStrokeStyle(2.5, 0x7f1d1d);
    const belly = s.add.ellipse(0, 10, 32, 24, 0xfed7aa, 0.9);

    this.visual.add([
      hornL,
      hornR,
      this.parts.footL,
      this.parts.footR,
      torso,
      belly,
      this.parts.armL,
      this.parts.armR
    ]);
  }

  triggerSpecialAbility(onImpact) {
    // Mega Smash: heavy slam down (or instant ground shockwave if already grounded)
    const grounded = this.body.blocked.down || this.body.touching.down;
    this.isGroundSmashing = true;

    const emitShockwave = () => {
      this.isGroundSmashing = false;
      this.playSquash(1.42, 0.65, 220);
      this.scene.cameras.main.shake(180, 0.012);
      this.spawnDust(0xf97316, 14);

      const wave = this.scene.add.ellipse(this.x, this.y + 24, 30, 14, 0xf97316, 0.7).setDepth(26);
      this.scene.tweens.add({
        targets: wave,
        scaleX: 7,
        scaleY: 2.2,
        alpha: 0,
        duration: 360,
        onComplete: () => wave.destroy()
      });

      if (onImpact) {
        onImpact({
          characterId: 'grumbo',
          type: 'mega_smash',
          x: this.x,
          y: this.y,
          radius: 165
        });
      }
    };

    if (grounded) {
      this.body.setVelocityY(-240);
      this.scene.time.delayedCall(150, emitShockwave);
    } else {
      this.body.setVelocityY(this.stats.abilityPower);
      this.scene.time.delayedCall(220, emitShockwave);
    }

    return { type: 'mega_smash' };
  }
}
