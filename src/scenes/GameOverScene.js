import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig.js';
import audioManager from '../systems/AudioManager.js';
import GameOverPanel from '../ui/GameOverPanel.js';
import socketMultiplayer from '../multiplayer/SocketMultiplayer.js';
import progressManager from '../systems/ProgressManager.js';
import appShell from '../ui/AppShell.js';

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
    appShell.onGameplayEnd();
    this.registry.set('heroId', progressManager.getSelectedCharacter());
    audioManager.setSceneToken(this.sceneToken);
    audioManager.stopBossAudio();
    audioManager.stopAmbience();
    audioManager.playMusic('gameover', this.sceneToken);

    const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_boss_arena');
    bg.setScale(Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height));
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x050210, 0.72);

    const online = this.stats.online && socketMultiplayer.mode === 'online';
    const doRestart = () => {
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
    };
    const doHome = () => {
      if (online) socketMultiplayer.leaveRoom();
      this.scene.start('MainMenuScene');
    };
    if (online) {
      this.unsub = socketMultiplayer.on((ev, p) => {
        if (ev !== 'net_event') return;
        if (p?.type === 'restart') doRestart();
        else if (p?.type === 'home') {
          appShell.toast('Your partner left the game.');
          doHome();
        }
      });
      this.events.once('shutdown', () => this.unsub && this.unsub());
    }

    new GameOverPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, this.stats, {
      onRestart: () => {
        if (online) socketMultiplayer.sendEvent('restart', {});
        doRestart();
      },
      onMainMenu: () => {
        if (online) socketMultiplayer.sendEvent('home', {});
        doHome();
      }
    });
  }
}
