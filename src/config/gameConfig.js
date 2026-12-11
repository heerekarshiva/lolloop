export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

export const EMOTIONS = {
  happy: {
    id: 'happy',
    label: 'Happy',
    keyHint: '2 / X',
    color: 0xffd166,
    hex: '#ffd166',
    cssGlow: 'rgba(255, 209, 102, 0.7)',
    description: 'Activates friendly bloom switches & heart bridges',
    icon: '😊'
  },
  angry: {
    id: 'angry',
    label: 'Angry',
    keyHint: '1 / Z',
    color: 0xff4d6d,
    hex: '#ff4d6d',
    cssGlow: 'rgba(255, 77, 109, 0.75)',
    description: 'Powers heavy magma/power gates & breaks barriers',
    icon: '😠'
  },
  scared: {
    id: 'scared',
    label: 'Scared',
    keyHint: '3 / C',
    color: 0xa855f7,
    hex: '#a855f7',
    cssGlow: 'rgba(168, 85, 247, 0.72)',
    description: 'Reveals hidden phantom & safe spectral paths',
    icon: '😨'
  },
  sad: {
    id: 'sad',
    label: 'Sad',
    keyHint: '4 / V',
    color: 0x38bdf8,
    hex: '#38bdf8',
    cssGlow: 'rgba(56, 189, 248, 0.7)',
    description: 'Cools lava vents, fills water basins & calms geysers',
    icon: '😢'
  },
  excited: {
    id: 'excited',
    label: 'Excited',
    keyHint: '5 / B',
    color: 0xf59e0b,
    hex: '#f59e0b',
    cssGlow: 'rgba(245, 158, 11, 0.75)',
    description: 'Supercharges energy pylons & turbo boost pads',
    icon: '🤩'
  }
};

export const EMOTION_ORDER = ['angry', 'happy', 'scared', 'sad', 'excited'];

export const CHARACTERS = {
  bloby: {
    id: 'bloby',
    name: 'Bloby',
    title: 'The Cute Monster',
    personality: 'Innocent, funny, playful & unpredictable',
    abilityName: 'Super Bounce',
    abilityDesc: 'Elastic mega-launch that propels high & bounces off hazards',
    primaryColor: 0x8b5cf6,
    secondaryColor: 0xc084fc,
    bellyColor: 0xddd6fe,
    accentHex: '#a855f7',
    stats: {
      speed: 285,
      accel: 1250,
      jumpVelocity: -640,
      gravityY: 1120,
      bounce: 0.28,
      abilityCooldown: 2400,
      abilityPower: 860,
      maxJumps: 1,
      weight: 0.85
    },
    badges: ['High Jump', 'Elastic Bounce', 'Fast Recovery']
  },
  grumbo: {
    id: 'grumbo',
    name: 'Grumbo',
    title: 'The Power Monster',
    personality: 'Strong, fearless, competitive & secretly caring',
    abilityName: 'Mega Smash',
    abilityDesc: 'Crushing ground-slam shockwave that shatters blocks & stuns foes',
    primaryColor: 0xef4444,
    secondaryColor: 0xf97316,
    bellyColor: 0xfed7aa,
    accentHex: '#f97316',
    stats: {
      speed: 235,
      accel: 820,
      jumpVelocity: -545,
      gravityY: 1380,
      bounce: 0.05,
      abilityCooldown: 2800,
      abilityPower: 760,
      maxJumps: 1,
      weight: 1.5
    },
    badges: ['Heavy Physics', 'Ground Shockwave', 'Strong Impact']
  },
  zippy: {
    id: 'zippy',
    name: 'Zippy',
    title: 'The Crazy Monster',
    personality: 'Energetic, clever, speedy & adventurous',
    abilityName: 'Lightning Dash',
    abilityDesc: 'Electric burst dash across wide gaps with mid-air agility',
    primaryColor: 0x0ea5e9,
    secondaryColor: 0x38bdf8,
    bellyColor: 0xbae6fd,
    accentHex: '#38bdf8',
    stats: {
      speed: 355,
      accel: 1950,
      jumpVelocity: -575,
      gravityY: 1180,
      bounce: 0.1,
      abilityCooldown: 1900,
      abilityPower: 720,
      maxJumps: 2,
      weight: 0.9
    },
    badges: ['Max Speed', 'Double Jump', 'Lightning Dash']
  }
};

export const CHARACTER_ORDER = ['bloby', 'grumbo', 'zippy'];

export const ENVIRONMENTS = {
  fantasy_island: {
    id: 'fantasy_island',
    name: 'Fantasy Island',
    subtitle: 'Floating Castles & Sky Bridges',
    bgKey: 'bg_fantasy_island',
    skyTop: 0x3b82f6,
    skyBottom: 0xfde68a,
    platformFill: 0x4ade80,
    platformStroke: 0x166534,
    platformTrim: 0x94a3b8,
    hazardColor: 0x38bdf8,
    particleColor: 0xfef08a,
    ambienceType: 'wind'
  },
  candy_world: {
    id: 'candy_world',
    name: 'Candy World',
    subtitle: 'Peppermint Cliffs & Sugar Chaos',
    bgKey: 'bg_candy_world',
    skyTop: 0xf472b6,
    skyBottom: 0xfef3c7,
    platformFill: 0xf9a8d4,
    platformStroke: 0xbe185d,
    platformTrim: 0xffffff,
    hazardColor: 0xfb7185,
    particleColor: 0xfde047,
    ambienceType: 'sparkle'
  },
  lava_world: {
    id: 'lava_world',
    name: 'Lava World',
    subtitle: 'Volcano of Lost Energy',
    bgKey: 'bg_lava_world',
    skyTop: 0x450a0a,
    skyBottom: 0xea580c,
    platformFill: 0x334155,
    platformStroke: 0x0f172a,
    platformTrim: 0xf97316,
    hazardColor: 0xff4500,
    particleColor: 0xfb923c,
    ambienceType: 'volcano'
  },
  magical_forest: {
    id: 'magical_forest',
    name: 'Magical Forest',
    subtitle: 'The Sleeping Enchanted Canopy',
    bgKey: 'bg_magical_forest',
    skyTop: 0x064e3b,
    skyBottom: 0x2dd4bf,
    platformFill: 0x10b981,
    platformStroke: 0x065f46,
    platformTrim: 0xa78bfa,
    hazardColor: 0xc084fc,
    particleColor: 0x67e8f9,
    ambienceType: 'forest'
  }
};

export const ENVIRONMENT_ORDER = [
  'fantasy_island',
  'candy_world',
  'lava_world',
  'magical_forest'
];

export const CHAPTERS = [
  {
    id: 1,
    key: 'chapter_1',
    title: 'Fantasy Island Mystery',
    environment: 'fantasy_island',
    bgKey: 'bg_fantasy_island',
    bossId: 'cloud_cracker',
    bossName: 'Cloud Cracker',
    fragmentName: 'Sky Shard of Joy',
    description:
      'Master movement and emotion switches across floating islands to defeat Cloud Cracker.',
    objectives: [
      { id: 'move_emotion', label: 'Use Emotion Switches to extend sky bridges', target: 3 },
      { id: 'collect_crystals', label: 'Collect Emotion Crystals', target: 8 },
      { id: 'defeat_boss', label: 'Defeat Cloud Cracker', target: 1 }
    ]
  },
  {
    id: 2,
    key: 'chapter_2',
    title: 'The Great Candy Chaos',
    environment: 'candy_world',
    bgKey: 'bg_candy_world',
    bossId: 'sugar_scrambler',
    bossName: 'Sugar Scrambler',
    fragmentName: 'Sweet Shard of Wonder',
    description:
      'Cross moving wafer platforms, solve color-emotion locks, and stop Sugar Scrambler.',
    objectives: [
      { id: 'color_puzzles', label: 'Solve Candy Emotion Gates', target: 3 },
      { id: 'secret_route', label: 'Find Hidden Secret Star', target: 1 },
      { id: 'defeat_boss', label: 'Defeat Sugar Scrambler', target: 1 }
    ]
  },
  {
    id: 3,
    key: 'chapter_3',
    title: 'Volcano of Lost Energy',
    environment: 'lava_world',
    bgKey: 'bg_lava_world',
    bossId: 'ember_golem',
    bossName: 'Ember Golem',
    fragmentName: 'Flame Shard of Courage',
    description:
      'Cool volcanic vents with Sad, smash rune locks with Angry & abilities, and topple Ember Golem.',
    objectives: [
      { id: 'ancient_mechanisms', label: 'Activate Ancient Mechanisms', target: 3 },
      { id: 'use_ability', label: 'Use Special Abilities in Volcanic Trials', target: 3 },
      { id: 'defeat_boss', label: 'Defeat Ember Golem', target: 1 }
    ]
  },
  {
    id: 4,
    key: 'chapter_4',
    title: 'The Sleeping Forest',
    environment: 'magical_forest',
    bgKey: 'bg_magical_forest',
    bossId: 'glitch_keeper',
    bossName: 'Glitch Keeper',
    fragmentName: 'Heart Shard of Harmony',
    description:
      'Reveal phantom paths with Scared, align all five emotions, and banish the Glitch Keeper.',
    objectives: [
      { id: 'phantom_paths', label: 'Reveal Hidden Safe Paths (Scared)', target: 2 },
      { id: 'harmony_shrines', label: 'Awaken Ancient Harmony Shrines', target: 4 },
      { id: 'defeat_boss', label: 'Defeat the Glitch Keeper', target: 1 }
    ]
  }
];
