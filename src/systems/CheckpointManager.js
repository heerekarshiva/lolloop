import Phaser from 'phaser';
import audioManager from './AudioManager.js';

/**
 * Optional Checkpoints for Unlimited Mode:
 * - Saves last activated spawn X/Y
 * - Grants one-time activation bonus & prevents duplicate rewards
 * - Cleans up off-screen checkpoints
 */
export default class CheckpointManager {
  constructor(scene, player, sceneToken) {
    this.scene = scene;
    this.player = player;
    this.sceneToken = sceneToken;
    this.checkpoints = [];
    this.savedPoint = { x: 180, y: 470 };
    this.activatedCount = 0;
  }

  spawnCheckpoint(x, y) {
    const pole = this.scene.add.rectangle(x, y - 34, 8, 68, 0xe2e8f0).setDepth(7);
    const flag = this.scene.add
      .triangle(x + 18, y - 54, -14, -12, 18, 0, -14, 12, 0xf43f5e)
      .setDepth(8);
    const cp = { x, y, pole, flag, activated: false };
    this.checkpoints.push(cp);
    return cp;
  }

  update(cullBeforeX, onActivate) {
    for (let i = this.checkpoints.length - 1; i >= 0; i--) {
      const cp = this.checkpoints[i];
      if (cp.x < cullBeforeX) {
        cp.pole.destroy();
        cp.flag.destroy();
        this.checkpoints.splice(i, 1);
        continue;
      }

      if (!cp.activated) {
        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, cp.x, cp.y - 24);
        if (dist < 56) {
          cp.activated = true;
          this.activatedCount += 1;
          this.savedPoint = { x: cp.x, y: cp.y - 54 };
          cp.flag.setFillStyle(0x4ade80);
          audioManager.playCheckpoint(this.sceneToken);

          const toast = this.scene.add
            .text(cp.x, cp.y - 96, 'CHECKPOINT SAVED! +100', {
              fontFamily: 'Fredoka',
              fontSize: '15px',
              color: '#4ade80',
              stroke: '#09061a',
              strokeThickness: 4
            })
            .setOrigin(0.5)
            .setDepth(35);
          this.scene.tweens.add({
            targets: toast,
            y: toast.y - 34,
            alpha: 0,
            duration: 900,
            onComplete: () => toast.destroy()
          });

          if (onActivate) onActivate(cp);
        }
      }
    }
  }

  getRespawnPoint() {
    return this.savedPoint;
  }

  destroyAll() {
    for (const cp of this.checkpoints) {
      cp.pole.destroy();
      cp.flag.destroy();
    }
    this.checkpoints = [];
  }
}
