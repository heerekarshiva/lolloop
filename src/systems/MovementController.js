import Phaser from 'phaser';
import progressManager from './ProgressManager.js';

/**
 * Player 2 – Movement Controller
 * Supports Arrow keys + WASD + Space/Shift/Enter/E + Touch input flags,
 * with coyote time and jump buffering for crisp platformer feel.
 */
export default class MovementController {
  constructor(scene, character, abilityManager) {
    this.scene = scene;
    this.character = character;
    this.abilityManager = abilityManager;

    this.cursors = scene.input.keyboard.createCursorKeys();
    this.keys = scene.input.keyboard.addKeys({
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      shift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
      enter: Phaser.Input.Keyboard.KeyCodes.ENTER,
      abilityE: Phaser.Input.Keyboard.KeyCodes.E,
      abilityK: Phaser.Input.Keyboard.KeyCodes.K
    });

    this.touchState = {
      left: false,
      right: false,
      jumpPressed: false,
      abilityPressed: false,
      crouch: false
    };

    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpsUsed = 0;
    this.wasGrounded = false;
  }

  setTouchInput(action, active) {
    if (action === 'left') this.touchState.left = active;
    if (action === 'right') this.touchState.right = active;
    if (action === 'jump' && active) this.touchState.jumpPressed = true;
    if (action === 'ability' && active) this.touchState.abilityPressed = true;
    if (action === 'crouch') this.touchState.crouch = active;
  }

  update(delta) {
    if (!this.character || !this.character.body || this.character.isDead) return;

    const body = this.character.body;
    const stats = this.character.stats;
    const dt = delta / 1000;
    const grounded = body.blocked.down || body.touching.down;

    if (grounded) {
      if (!this.wasGrounded) {
        this.character.onLand(Math.abs(this.character.prevVelocityY || 0));
      }
      this.coyoteTimer = 110;
      this.jumpsUsed = 0;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - delta);
    }
    this.wasGrounded = grounded;
    this.character.prevVelocityY = body.velocity.y;

    const moveLeft = this.cursors.left.isDown || this.keys.left.isDown || this.touchState.left;
    const moveRight = this.cursors.right.isDown || this.keys.right.isDown || this.touchState.right;

    let targetDir = 0;
    if (moveLeft) targetDir -= 1;
    if (moveRight) targetDir += 1;

    if (!this.character.isDashing) {
      const targetVx = targetDir * stats.speed * (this.character.speedMultiplier || 1);
      const sens = progressManager.getSettings().sensitivity || 1;
      const accel = (grounded ? stats.accel : stats.accel * 0.72) * sens;
      const vx = body.velocity.x;
      if (vx < targetVx) {
        body.setVelocityX(Math.min(targetVx, vx + accel * dt));
      } else if (vx > targetVx) {
        body.setVelocityX(Math.max(targetVx, vx - accel * dt));
      }
      if (targetDir !== 0) {
        this.character.setFacing(targetDir);
      }
    }

    // crouch (S / Down / touch): slows the monster slightly and shrinks the squash pose
    const crouching = this.cursors.down?.isDown || this.keys.down?.isDown || this.touchState.crouch;
    this.character.isCrouching = Boolean(crouching && grounded);
    if (this.character.isCrouching) body.setVelocityX(body.velocity.x * 0.86);

    const jumpJustPressed =
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.keys.up) ||
      Phaser.Input.Keyboard.JustDown(this.keys.space) ||
      this.touchState.jumpPressed;
    this.touchState.jumpPressed = false;

    if (jumpJustPressed) {
      this.jumpBufferTimer = 130;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - delta);
    }

    const canGroundJump = this.coyoteTimer > 0 && this.jumpsUsed === 0;
    const canAirJump = !grounded && this.jumpsUsed > 0 && this.jumpsUsed < stats.maxJumps;

    if (this.jumpBufferTimer > 0 && (canGroundJump || canAirJump)) {
      const power = canAirJump ? stats.jumpVelocity * 0.92 : stats.jumpVelocity;
      body.setVelocityY(power);
      this.jumpsUsed += 1;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.character.onJump(canAirJump);
    }

    const abilityPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.shift) ||
      Phaser.Input.Keyboard.JustDown(this.keys.enter) ||
      Phaser.Input.Keyboard.JustDown(this.keys.abilityE) ||
      Phaser.Input.Keyboard.JustDown(this.keys.abilityK) ||
      this.touchState.abilityPressed;
    this.touchState.abilityPressed = false;

    if (abilityPressed && this.abilityManager) {
      this.abilityManager.activate();
    }
  }
}
