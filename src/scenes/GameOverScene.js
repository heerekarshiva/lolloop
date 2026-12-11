import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import audioManager from '../systems/AudioManager.js';
import GameOverPanel from '../ui/GameOverPanel.js';

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' });
  }

  init(data) {
    this.stats = {
      mode: data?.mode || 'unlimited',
      chapterId: data?.chapterId || 1,
      online: Boolean(data?.online),
      score: data?.score || 0,
      bestScore: data?.bestScore || 0,
      distance: data?.distance || 0,
      stage: data?.stage || 1,
      collectibles: data?.collectibles || 0,
      challengesCompleted: data?.challengesCompleted || 0,
      isNewHigh: Boolean(data?.isNewHigh)
    };
  }

  create() {
    this.sceneToken = `gameover_${Date.now()}`;
    audioManager.setSceneToken(this.sceneToken);
    audioManager.stopBossAudio();
    audioManager.stopAmbience();
    audioManager.playMusic('gameover', this.sceneToken);

    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_boss_arena');
    bg.setScale(Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height));
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050210, 0.72);

    new GameOverPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, this.stats, {
      onRestart: () => {
        if (this.stats.mode === 'story') {
          this.scene.start('StoryModeScene', {
            view: 'play',
            chapterId: this.stats.chapterId,
            online: this.stats.online
          });
        } else {
          this.scene.start('UnlimitedModeScene', {
            view: 'play',
            online: this.stats.online
          });
        }
      },
      onMainMenu: () => this.scene.start('MainMenuScene')
    });
  }
}
