import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import audioManager from '../systems/AudioManager.js';
import socketMultiplayer from '../multiplayer/SocketMultiplayer.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;

    this.add
      .text(cx, cy - 52, 'EMOTION MONSTER', {
        fontFamily: 'Fredoka',
        fontSize: '42px',
        color: '#fde047'
      })
      .setOrigin(0.5);

    this.add
      .rectangle(cx, cy + 10, 420, 22, 0x1e1b4b)
      .setStrokeStyle(2, 0xa855f7);
    const barFill = this.add
      .rectangle(cx - 206, cy + 10, 8, 14, 0x38bdf8)
      .setOrigin(0, 0.5);
    const pct = this.add
      .text(cx, cy + 44, 'Loading Emotionia... 0%', {
        fontFamily: 'Nunito',
        fontSize: '16px',
        color: '#cbd5e1'
      })
      .setOrigin(0.5);

    this.load.on('progress', (val) => {
      barFill.width = Math.max(8, 412 * val);
      pct.setText(`Loading Emotionia... ${Math.round(val * 100)}%`);
    });

    this.load.on('loaderror', (file) => {
      console.warn('Asset load fallback:', file?.key);
    });

    // Root-relative paths so /room/ABC123 deep links load assets cleanly
    this.load.image('bg_fantasy_island', '/assets/backgrounds/fantasy_island.jpg');
    this.load.image('bg_fantasy_sky', '/assets/backgrounds/fantasy_sky.jpg');
    this.load.image('bg_candy_world', '/assets/backgrounds/candy_world.jpg');
    this.load.image('bg_lava_world', '/assets/backgrounds/lava_world.jpg');
    this.load.image('bg_magical_forest', '/assets/backgrounds/magical_forest.jpg');
    this.load.image('bg_character_select', '/assets/backgrounds/character_select.jpg');
    this.load.image('bg_emotion_portal', '/assets/backgrounds/emotion_portal.jpg');
    this.load.image('bg_boss_arena', '/assets/backgrounds/boss_arena.jpg');
    this.load.image('bg_victory_celebration', '/assets/backgrounds/victory_celebration.jpg');
    this.load.image('bg_crystal_cavern', '/assets/backgrounds/crystal_cavern.jpg');

    this.load.image('portrait_bloby', '/assets/characters/bloby_portrait.png');
    this.load.image('portrait_grumbo', '/assets/characters/grumbo_portrait.png');
    this.load.image('portrait_zippy', '/assets/characters/zippy_portrait.png');
  }

  create() {
    const unlockOnce = () => {
      audioManager.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });

    // If user opened a shared room link (/room/ABC123), jump straight into Room Lobby!
    const roomCode = socketMultiplayer.extractRoomCodeFromUrl();
    if (roomCode) {
      this.scene.start('RoomLobbyScene', { joinCode: roomCode });
    } else {
      this.scene.start('MainMenuScene');
    }
  }
}
