import Bloby from './Bloby.js';
import Grumbo from './Grumbo.js';
import Zippy from './Zippy.js';

export function createCharacter(scene, x, y, characterId, sceneToken) {
  if (characterId === 'grumbo') return new Grumbo(scene, x, y, sceneToken);
  if (characterId === 'zippy') return new Zippy(scene, x, y, sceneToken);
  return new Bloby(scene, x, y, sceneToken);
}
