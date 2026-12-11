import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config/gameConfig.js';
import BootScene from './scenes/BootScene.js';
import MainMenuScene from './scenes/MainMenuScene.js';
import ModeSelectionScene from './scenes/ModeSelectionScene.js';
import CharacterSelectionScene from './scenes/CharacterSelectionScene.js';
import RoomLobbyScene from './scenes/RoomLobbyScene.js';
import StoryModeScene from './scenes/StoryModeScene.js';
import UnlimitedModeScene from './scenes/UnlimitedModeScene.js';
import GameOverScene from './scenes/GameOverScene.js';
import VictoryScene from './scenes/VictoryScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#0a0718',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 },
      debug: false
    }
  },
  scene: [
    BootScene,
    MainMenuScene,
    ModeSelectionScene,
    CharacterSelectionScene,
    RoomLobbyScene,
    StoryModeScene,
    UnlimitedModeScene,
    GameOverScene,
    VictoryScene
  ]
};

const game = new Phaser.Game(config);
export default game;
