/**
 * Shared pure-JS catalog used by BOTH the Node.js authoritative server
 * and the 2D Phaser 3 client so physics, worlds, and levels never drift.
 */

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

export const EMOTIONS_2D = {
  angry: {
    id: 'angry',
    label: 'ANGRY',
    colorHex: '#ef4444',
    colorInt: 0xef4444,
    keyHint: '1',
    speedScale: 1.06,
    jumpScale: 0.96,
    gravityScale: 1.15,
    sizeScale: 1.08,
    power: 'Smashes obstacles, breaks walls & triggers ground smash!'
  },
  happy: {
    id: 'happy',
    label: 'HAPPY',
    colorHex: '#facc15',
    colorInt: 0xfacc15,
    keyHint: '2',
    speedScale: 1.05,
    jumpScale: 1.24,
    gravityScale: 0.84,
    sizeScale: 1.0,
    power: 'Extremely bouncy! Super jumps & bounces higher on jelly pads!'
  },
  scared: {
    id: 'scared',
    label: 'SCARED',
    colorHex: '#3b82f6',
    colorInt: 0x3b82f6,
    keyHint: '3',
    speedScale: 1.32,
    jumpScale: 1.04,
    gravityScale: 0.96,
    sizeScale: 0.94,
    power: 'Runs away fast, reveals hidden ghost paths & evades enemies!'
  },
  sad: {
    id: 'sad',
    label: 'SAD',
    colorHex: '#a855f7',
    colorInt: 0xa855f7,
    keyHint: '4',
    speedScale: 0.74,
    jumpScale: 0.92,
    gravityScale: 1.06,
    sizeScale: 0.62,
    power: 'Slow & droopy! Squeezes through narrow gaps & activates pressure plates!'
  },
  excited: {
    id: 'excited',
    label: 'EXCITED',
    colorHex: '#f97316',
    colorInt: 0xf97316,
    keyHint: '5',
    speedScale: 1.35,
    jumpScale: 1.14,
    gravityScale: 0.94,
    sizeScale: 1.02,
    power: 'Extra speed + dash boost & powers rotating gear mechanisms!'
  }
};

export const EMOTION_IDS = ['angry', 'happy', 'scared', 'sad', 'excited'];

export const CHARACTERS_2D = {
  bloby: {
    id: 'bloby',
    name: 'Bloby',
    title: 'The Jelly Bounce Hero',
    ability: 'Super Bounce',
    personality: 'Playful, squishy & full of bounce',
    portrait: '/assets/characters/bloby_portrait.png',
    colorInt: 0x8b5cf6,
    accentHex: '#c084fc',
    baseSpeed: 295,
    jumpVel: -590,
    gravity: 1180,
    bounceFactor: 0.3
  },
  grumbo: {
    id: 'grumbo',
    name: 'Grumbo',
    title: 'The Power Bruiser',
    ability: 'Mega Smash',
    personality: 'Tough, fearless & secretly caring',
    portrait: '/assets/characters/grumbo_portrait.png',
    colorInt: 0xef4444,
    accentHex: '#f97316',
    baseSpeed: 255,
    jumpVel: -545,
    gravity: 1280,
    bounceFactor: 0.08
  },
  zippy: {
    id: 'zippy',
    name: 'Zippy',
    title: 'The Lightning Sprinter',
    ability: 'Lightning Dash',
    personality: 'Energetic, speedy & adventurous',
    portrait: '/assets/characters/zippy_portrait.png',
    colorInt: 0x0ea5e9,
    accentHex: '#38bdf8',
    baseSpeed: 345,
    jumpVel: -565,
    gravity: 1200,
    bounceFactor: 0.14
  }
};

export const SKINS_2D = [
  { id: 'default', name: 'Original', tint: 0xffffff, icon: '👾' },
  { id: 'royal', name: 'Royal Crown', tint: 0xfde047, icon: '👑' },
  { id: 'cosmic', name: 'Cosmic Neon', tint: 0x67e8f9, icon: '✨' },
  { id: 'flame', name: 'Inferno', tint: 0xfb923c, icon: '🔥' }
];

export const WORLDS_2D = [
  {
    id: 'candy_kingdom',
    index: 1,
    name: 'Candy Kingdom',
    subtitle: 'Candy Mountains, Chocolate Rivers & Jelly Sweets',
    bgKey: 'bg_candy_world',
    bgUrl: '/assets/backgrounds/candy_world.jpg',
    skyTop: '#f472b6',
    skyBottom: '#fef3c7',
    groundColor: 0xf472b6,
    trimColor: 0xffffff,
    riverColor: 0x78350f,
    bossName: 'Lord Caramel',
    mapPos: { x: 16, y: 58 }
  },
  {
    id: 'lava_land',
    index: 2,
    name: 'Lava Land',
    subtitle: 'Volcanoes, Lava Rivers & Destructible Walls',
    bgKey: 'bg_lava_world',
    bgUrl: '/assets/backgrounds/lava_world.jpg',
    skyTop: '#7c2d12',
    skyBottom: '#fb923c',
    groundColor: 0x334155,
    trimColor: 0xf97316,
    riverColor: 0xea580c,
    bossName: 'Magma Rex',
    mapPos: { x: 34, y: 34 }
  },
  {
    id: 'haunted_forest',
    index: 3,
    name: 'Haunted Forest',
    subtitle: 'Glowing Mushrooms, Ghosts & Disappearing Paths',
    bgKey: 'bg_magical_forest',
    bgUrl: '/assets/backgrounds/magical_forest.jpg',
    skyTop: '#064e3b',
    skyBottom: '#2dd4bf',
    groundColor: 0x059669,
    trimColor: 0xc084fc,
    riverColor: 0x312e81,
    bossName: 'Phantom Hollow',
    mapPos: { x: 52, y: 64 }
  },
  {
    id: 'frozen_mountains',
    index: 4,
    name: 'Frozen Mountains',
    subtitle: 'Ice Bridges, Slippery Slopes & Snow Monsters',
    bgKey: 'bg_frozen_mountains',
    bgUrl: '/assets/backgrounds/frozen_mountains.jpg',
    skyTop: '#1e3a8a',
    skyBottom: '#bae6fd',
    groundColor: 0x38bdf8,
    trimColor: 0xf8fafc,
    riverColor: 0x0284c7,
    bossName: 'Glacier Titan',
    mapPos: { x: 70, y: 32 }
  },
  {
    id: 'crazy_galaxy',
    index: 5,
    name: 'Crazy Galaxy',
    subtitle: 'Floating Planets, Gravity Puzzles & Energy Portals',
    bgKey: 'bg_crazy_galaxy',
    bgUrl: '/assets/backgrounds/crazy_galaxy.jpg',
    skyTop: '#2e1065',
    skyBottom: '#a855f7',
    groundColor: 0x7c3aed,
    trimColor: 0x38bdf8,
    riverColor: 0x1e1b4b,
    bossName: 'The Emotion Eater',
    mapPos: { x: 86, y: 54 }
  }
];

/**
 * Generates level data for any (worldId, levelNum 1..6 where 6 is Boss Stage).
 * Level 1-5 of World 1 are crafted with escalating mechanics; Worlds 2-5 reuse
 * the same deterministic parametric builder with world-specific themes & gimmicks.
 */
export function build2DLevelSpec(worldId, levelNum = 1) {
  const world = WORLDS_2D.find((w) => w.id === worldId) || WORLDS_2D[0];
  const lvl = Math.max(1, Math.min(6, Number(levelNum) || 1));
  const isBoss = lvl === 6;
  const isIce = world.id === 'frozen_mountains';
  const isLowGrav = world.id === 'crazy_galaxy';

  const platforms = [];
  const walls = [];
  const switches = [];
  const obstacles = [];
  const collectibles = [];
  const checkpoints = [];
  let boss = null;

  // Starting safe island
  platforms.push({ id: 'p_start', x: 220, y: 580, w: 380, h: 48, kind: 'solid', ice: isIce });
  collectibles.push({ id: 'c_1', x: 240, y: 515, kind: 'crystal' });
  collectibles.push({ id: 'c_2', x: 320, y: 515, kind: 'crystal' });

  if (isBoss) {
    // Approach + Boss Arena
    platforms.push({ id: 'p_app', x: 540, y: 540, w: 180, h: 36, kind: 'jelly' });
    platforms.push({ id: 'p_arena', x: 1120, y: 560, w: 860, h: 52, kind: 'solid', ice: isIce });
    platforms.push({ id: 'p_high1', x: 860, y: 420, w: 150, h: 24, kind: 'solid' });
    platforms.push({ id: 'p_high2', x: 1380, y: 420, w: 150, h: 24, kind: 'solid' });
    collectibles.push({ id: 'c_b1', x: 860, y: 370, kind: 'heart' });
    collectibles.push({ id: 'c_b2', x: 1380, y: 370, kind: 'star' });
    checkpoints.push({ id: 'cp_boss', x: 740, y: 506 });

    boss = {
      name: world.bossName,
      x: 1200,
      y: 455,
      originX: 1200,
      hp: 4 + world.index,
      maxHp: 4 + world.index,
      targetEmotion: EMOTION_IDS[(world.index + 1) % EMOTION_IDS.length],
      stunUntil: 0,
      defeated: false
    };

    return {
      world,
      levelNum: lvl,
      isBoss: true,
      gravityScale: isLowGrav ? 0.78 : 1,
      worldWidth: 1700,
      goal: { x: 1460, y: 495, active: false },
      platforms,
      walls,
      switches,
      obstacles,
      collectibles,
      checkpoints,
      boss
    };
  }

  // Standard 5-stage progression per world (all reachable jumps <= 145px gap, <= 82px step!)
  let curX = 480;
  const seed = world.index * 10 + lvl;

  // Segment 1: Jelly bounce or moving platform
  platforms.push({
    id: 'p_1',
    x: curX + 90,
    y: 545,
    w: 170,
    h: 32,
    kind: world.id === 'candy_kingdom' || lvl % 2 === 1 ? 'jelly' : 'moving',
    originX: curX + 90,
    rangeX: 65,
    speed: 1.4
  });
  collectibles.push({ id: 'c_3', x: curX + 90, y: 460, kind: 'crystal' });
  curX += 265;

  // Segment 2: Destructible Angry Wall
  platforms.push({ id: 'p_2', x: curX + 120, y: 525, w: 280, h: 42, kind: 'solid', ice: isIce });
  walls.push({
    id: 'w_angry',
    x: curX + 140,
    y: 450,
    w: 44,
    h: 108,
    requiredEmotion: 'angry',
    broken: false,
    label: 'ANGRY SMASH!'
  });
  collectibles.push({ id: 'c_4', x: curX + 205, y: 470, kind: 'crystal' });
  curX += 335;

  // Segment 3: Sad Squeeze Tunnel + Pressure Plate
  platforms.push({ id: 'p_3', x: curX + 130, y: 525, w: 300, h: 42, kind: 'solid', ice: isIce });
  // Low ceiling above platform creating narrow squeeze tunnel (requires SAD shrink or P2 Crouch!)
  platforms.push({ id: 'p_ceil', x: curX + 130, y: 432, w: 150, h: 36, kind: 'solid' });
  switches.push({
    id: 'sw_sad',
    x: curX + 245,
    y: 492,
    requiredEmotion: 'sad',
    activated: false,
    label: 'SAD PRESSURE',
    spawnPlatform: { id: 'p_sad_bridge', x: curX + 355, y: 505, w: 145, h: 28, kind: 'solid' }
  });
  collectibles.push({ id: 'c_secret_sad', x: curX + 130, y: 380, kind: 'star' });
  checkpoints.push({ id: 'cp_1', x: curX + 255, y: 476 });
  curX += 460;

  // Segment 4: Scared Ghost Platform + Enemy Patrol
  platforms.push({
    id: 'p_ghost',
    x: curX + 75,
    y: 495,
    w: 150,
    h: 26,
    kind: 'ghost' // Solid only when SCARED!
  });
  platforms.push({ id: 'p_4', x: curX + 275, y: 495, w: 250, h: 42, kind: 'solid', ice: isIce });
  obstacles.push({
    id: 'obs_1',
    x: curX + 280,
    y: 455,
    originX: curX + 280,
    rangeX: 70,
    kind: world.id === 'lava_land' ? 'fire' : world.id === 'haunted_forest' ? 'ghost_enemy' : 'spinner'
  });
  collectibles.push({ id: 'c_5', x: curX + 75, y: 435, kind: 'crystal' });
  collectibles.push({ id: 'c_6', x: curX + 335, y: 430, kind: 'heart' });
  curX += 465;

  // Segment 5: Excited Rotating Mechanism -> Bridge to Goal Portal
  platforms.push({ id: 'p_5', x: curX + 120, y: 495, w: 240, h: 42, kind: 'solid', ice: isIce });
  switches.push({
    id: 'sw_excited',
    x: curX + 120,
    y: 462,
    requiredEmotion: 'excited',
    activated: false,
    label: 'EXCITED GEAR',
    spawnPlatform: { id: 'p_goal_bridge', x: curX + 315, y: 480, w: 150, h: 28, kind: 'solid' }
  });
  collectibles.push({ id: 'c_7', x: curX + 185, y: 430, kind: 'crystal' });
  curX += 430;

  // Final Goal Island
  platforms.push({ id: 'p_goal', x: curX + 120, y: 485, w: 260, h: 46, kind: 'solid', ice: isIce });
  collectibles.push({ id: 'c_8', x: curX + 60, y: 420, kind: 'crystal' });

  // Hidden Secret Passage platform high up on level 2+
  if (seed % 2 === 0 || lvl >= 2) {
    platforms.push({ id: 'p_secret', x: curX - 180, y: 345, w: 140, h: 22, kind: 'jelly' });
    collectibles.push({ id: 'c_secret_top', x: curX - 180, y: 290, kind: 'star' });
  }

  return {
    world,
    levelNum: lvl,
    isBoss: false,
    gravityScale: isLowGrav ? 0.78 : 1,
    worldWidth: curX + 320,
    goal: { x: curX + 165, y: 418, active: true },
    platforms,
    walls,
    switches,
    obstacles,
    collectibles,
    checkpoints,
    boss: null
  };
}
