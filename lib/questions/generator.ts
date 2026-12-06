import { createRNG, type SeededRNG } from '@/lib/engine/rng';

export interface TriviaQuestion {
  id: string;
  category: string;
  q: string;
  options: [string, string, string, string];
  correct: number;
}

export interface TrickQuestion {
  id: string;
  q: string;
  options: [string, string, string, string];
  winIdx: number;
}

export interface EmojiRiddle {
  id: string;
  emojis: string;
  category: string;
  answer: string;
  options: [string, string, string, string];
}

export interface WordBoard {
  id: string;
  theme: string;
  letters: string[];
  validWords: string[];
}

export interface LogicLockPuzzle {
  id: string;
  combo: [number, number, number];
  clues: [string, string, string];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function shuffleWithCorrect(
  rng: SeededRNG,
  correctText: string,
  distractors: [string, string, string]
): { options: [string, string, string, string]; correct: number } {
  const tagged = [
    { text: correctText, isCorrect: true },
    { text: distractors[0], isCorrect: false },
    { text: distractors[1], isCorrect: false },
    { text: distractors[2], isCorrect: false },
  ];
  const mixed = rng.shuffle(tagged);
  const correct = mixed.findIndex((item) => item.isCorrect);
  return {
    options: [mixed[0].text, mixed[1].text, mixed[2].text, mixed[3].text],
    correct: correct >= 0 ? correct : 0,
  };
}

function uniqueIntDistractors(
  rng: SeededRNG,
  answer: number,
  spread: number,
  minVal = 0
): [string, string, string] {
  const set = new Set<number>();
  let guard = 0;
  while (set.size < 3 && guard < 100) {
    guard++;
    const delta = rng.randomInt(-spread, spread);
    const candidate = answer + (delta === 0 ? rng.pick([-2, -1, 1, 2]) : delta);
    if (candidate !== answer && candidate >= minVal) {
      set.add(candidate);
    }
  }
  while (set.size < 3) {
    set.add(answer + set.size + 1);
  }
  const arr = Array.from(set);
  return [String(arr[0]), String(arr[1]), String(arr[2])];
}

// ─── 1. Curated + Unlimited Procedural Trivia ────────────────────────────────

interface RawTrivia {
  category: string;
  q: string;
  answer: string;
  wrong: [string, string, string];
}

const CURATED_TRIVIA: RawTrivia[] = [
  { category: 'Space', q: 'Which planet is closest to the Sun?', answer: 'Mercury', wrong: ['Venus', 'Mars', 'Earth'] },
  { category: 'Science', q: 'What is the speed of sound in dry air at 20°C?', answer: '343 m/s', wrong: ['150 m/s', '800 m/s', '1,200 m/s'] },
  { category: 'Biology', q: 'How many bones are in the adult human body?', answer: '206', wrong: ['180', '240', '300'] },
  { category: 'Chemistry', q: 'Which element has the chemical symbol "Au"?', answer: 'Gold', wrong: ['Silver', 'Argon', 'Copper'] },
  { category: 'Geography', q: 'What is the largest ocean on Earth?', answer: 'Pacific Ocean', wrong: ['Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean'] },
  { category: 'Space', q: 'Which planet is known for its prominent icy ring system?', answer: 'Saturn', wrong: ['Jupiter', 'Uranus', 'Neptune'] },
  { category: 'Geography', q: 'Which river is widely recognized as the longest in South America?', answer: 'Amazon River', wrong: ['Orinoco River', 'Paraná River', 'Nile River'] },
  { category: 'Tech', q: 'What does "HTTP" stand for?', answer: 'HyperText Transfer Protocol', wrong: ['High Transmission Text Path', 'Hyperlink Transport Terminal', 'Host Transfer Type Protocol'] },
  { category: 'Nature', q: 'Which mammal is capable of true sustained flight?', answer: 'Bat', wrong: ['Flying squirrel', 'Sugar glider', 'Ostrich'] },
  { category: 'History', q: 'In which year did humans first land on the Moon?', answer: '1969', wrong: ['1965', '1972', '1959'] },
  { category: 'Chemistry', q: 'What is the most abundant gas in Earth’s atmosphere?', answer: 'Nitrogen', wrong: ['Oxygen', 'Carbon dioxide', 'Argon'] },
  { category: 'Geometry', q: 'What is the sum of interior angles in any triangle?', answer: '180°', wrong: ['90°', '270°', '360°'] },
  { category: 'Food', q: 'Which spice comes from the dried stigmas of a crocus flower?', answer: 'Saffron', wrong: ['Turmeric', 'Cardamom', 'Paprika'] },
  { category: 'Tech', q: 'How many bits make one byte?', answer: '8', wrong: ['4', '16', '32'] },
  { category: 'Biology', q: 'Which organ produces insulin in the human body?', answer: 'Pancreas', wrong: ['Liver', 'Spleen', 'Kidney'] },
  { category: 'Space', q: 'What is the name of the galaxy closest to the Milky Way?', answer: 'Andromeda', wrong: ['Triangulum', 'Whirlpool', 'Sombrero'] },
  { category: 'Geography', q: 'Which country has the most natural lakes in the world?', answer: 'Canada', wrong: ['Finland', 'Russia', 'Brazil'] },
  { category: 'Physics', q: 'What SI unit is used to measure electrical resistance?', answer: 'Ohm', wrong: ['Watt', 'Volt', 'Ampere'] },
  { category: 'Nature', q: 'How many hearts does an octopus have?', answer: '3', wrong: ['1', '2', '4'] },
  { category: 'Music', q: 'How many keys are on a standard full-size piano?', answer: '88', wrong: ['76', '84', '92'] },
  { category: 'Geography', q: 'What is the capital city of Australia?', answer: 'Canberra', wrong: ['Sydney', 'Melbourne', 'Perth'] },
  { category: 'History', q: 'Which ancient wonder was located in Alexandria, Egypt?', answer: 'The Lighthouse of Alexandria', wrong: ['Colossus of Rhodes', 'Hanging Gardens', 'Temple of Artemis'] },
  { category: 'Science', q: 'At what temperature are Celsius and Fahrenheit equal?', answer: '-40°', wrong: ['0°', '-32°', '32°'] },
  { category: 'Chemistry', q: 'What is the chemical formula for table salt?', answer: 'NaCl', wrong: ['KCl', 'NaOH', 'CaCl2'] },
  { category: 'Sports', q: 'How many players are on a standard soccer team on the field?', answer: '11', wrong: ['9', '10', '12'] },
  { category: 'Tech', q: 'Which programming language was created by Brendan Eich in 1995?', answer: 'JavaScript', wrong: ['Python', 'Ruby', 'TypeScript'] },
  { category: 'Nature', q: 'What is the hardest naturally occurring mineral on the Mohs scale?', answer: 'Diamond', wrong: ['Quartz', 'Topaz', 'Corundum'] },
  { category: 'Geography', q: 'Which desert is the largest hot desert on Earth?', answer: 'Sahara', wrong: ['Gobi', 'Kalahari', 'Arabian'] },
  { category: 'Biology', q: 'Which blood cells carry oxygen using hemoglobin?', answer: 'Red blood cells', wrong: ['White blood cells', 'Platelets', 'Plasma cells'] },
  { category: 'Space', q: 'Which planet rotates on its side at roughly 98 degrees tilt?', answer: 'Uranus', wrong: ['Neptune', 'Venus', 'Mercury'] },
  { category: 'History', q: 'Who painted "The Starry Night" in 1889?', answer: 'Vincent van Gogh', wrong: ['Claude Monet', 'Pablo Picasso', 'Salvador Dalí'] },
  { category: 'Tech', q: 'What does "CPU" stand for in computing?', answer: 'Central Processing Unit', wrong: ['Core Program Utility', 'Central Power Unit', 'Compute Processing User'] },
  { category: 'Nature', q: 'Which bird can fly backward?', answer: 'Hummingbird', wrong: ['Kingfisher', 'Swift', 'Swallow'] },
  { category: 'Science', q: 'Which part of a plant absorbs most of its water and minerals?', answer: 'Roots', wrong: ['Petals', 'Bark', 'Stomata'] },
  { category: 'Geography', q: 'Which mountain range separates Europe from Asia?', answer: 'Ural Mountains', wrong: ['Alps', 'Caucasus', 'Carpathians'] },
  { category: 'Gaming', q: 'In chess, which piece can jump over other pieces?', answer: 'Knight', wrong: ['Bishop', 'Rook', 'Queen'] },
  { category: 'Physics', q: 'Which color of visible light has the shortest wavelength?', answer: 'Violet', wrong: ['Red', 'Green', 'Yellow'] },
  { category: 'Food', q: 'Guacamole is primarily made from which fruit?', answer: 'Avocado', wrong: ['Lime', 'Kiwi', 'Tomatillo'] },
  { category: 'Tech', q: 'Which port number is the default for HTTPS traffic?', answer: '443', wrong: ['80', '22', '8080'] },
  { category: 'Geography', q: 'Which continent contains the most sovereign countries?', answer: 'Africa', wrong: ['Asia', 'Europe', 'South America'] },
  { category: 'Biology', q: 'What pigment gives green plants their color and absorbs light?', answer: 'Chlorophyll', wrong: ['Melanin', 'Carotene', 'Keratin'] },
  { category: 'Space', q: 'What is the brightest star in Earth’s night sky?', answer: 'Sirius', wrong: ['Polaris', 'Betelgeuse', 'Vega'] },
  { category: 'Chemistry', q: 'Which liquid metal is liquid at standard room temperature?', answer: 'Mercury', wrong: ['Gallium', 'Lead', 'Sodium'] },
  { category: 'Math', q: 'What is the only even prime number?', answer: '2', wrong: ['0', '4', '6'] },
  { category: 'History', q: 'Which civilization built Machu Picchu?', answer: 'Inca', wrong: ['Maya', 'Aztec', 'Olmec'] },
];

const FACT_PAIRS: Array<{ cat: string; prompt: string; answer: string; pool: string[] }> = [
  { cat: 'Chemistry', prompt: 'Which chemical symbol belongs to Iron?', answer: 'Fe', pool: ['Ag', 'Pb', 'Cu', 'Zn', 'Sn', 'Hg'] },
  { cat: 'Chemistry', prompt: 'Which chemical symbol belongs to Potassium?', answer: 'K', pool: ['P', 'Pt', 'Po', 'Na', 'Li', 'Mg'] },
  { cat: 'Chemistry', prompt: 'Which chemical symbol belongs to Silver?', answer: 'Ag', pool: ['Au', 'Si', 'Sr', 'Al', 'S', 'Ar'] },
  { cat: 'Geography', prompt: 'What is the capital of Japan?', answer: 'Tokyo', pool: ['Kyoto', 'Osaka', 'Seoul', 'Sapporo'] },
  { cat: 'Geography', prompt: 'What is the capital of Canada?', answer: 'Ottawa', pool: ['Toronto', 'Vancouver', 'Montreal', 'Calgary'] },
  { cat: 'Geography', prompt: 'What is the capital of Brazil?', answer: 'Brasília', pool: ['Rio de Janeiro', 'São Paulo', 'Salvador', 'Lima'] },
  { cat: 'Space', prompt: 'Which moon orbits Saturn?', answer: 'Titan', pool: ['Europa', 'Phobos', 'Ganymede', 'Triton'] },
  { cat: 'Space', prompt: 'Which moon orbits Jupiter?', answer: 'Europa', pool: ['Titan', 'Triton', 'Deimos', 'Charon'] },
];

function buildProceduralTrivia(rng: SeededRNG, counter: number): TriviaQuestion {
  const mode = counter % 6;
  const id = `proc-trivia-${counter}-${rng.randomInt(1000, 9999)}`;

  if (mode === 0) {
    // Arithmetic sequence
    const start = rng.randomInt(2, 18);
    const step = rng.randomInt(3, 12);
    const seq = [start, start + step, start + step * 2, start + step * 3];
    const ans = start + step * 4;
    const { options, correct } = shuffleWithCorrect(rng, String(ans), uniqueIntDistractors(rng, ans, 8, 1));
    return {
      id,
      category: 'Logic',
      q: `What number completes the pattern: ${seq.join(', ')}, ?`,
      options,
      correct,
    };
  }

  if (mode === 1) {
    // Quick multiplication or percentage
    const a = rng.randomInt(11, 24);
    const b = rng.randomInt(3, 9);
    const ans = a * b;
    const { options, correct } = shuffleWithCorrect(rng, String(ans), uniqueIntDistractors(rng, ans, 12, 10));
    return {
      id,
      category: 'Math Sprint',
      q: `Quick math: What is ${a} × ${b}?`,
      options,
      correct,
    };
  }

  if (mode === 2) {
    // Binary conversion
    const n = rng.randomInt(5, 31);
    const bin = n.toString(2);
    const { options, correct } = shuffleWithCorrect(rng, String(n), uniqueIntDistractors(rng, n, 6, 1));
    return {
      id,
      category: 'Computer Science',
      q: `What decimal number does binary "${bin}" represent?`,
      options,
      correct,
    };
  }

  if (mode === 3) {
    // Polygon sides & degrees
    const shapes = [
      { name: 'Pentagon', sides: 5 },
      { name: 'Hexagon', sides: 6 },
      { name: 'Heptagon', sides: 7 },
      { name: 'Octagon', sides: 8 },
      { name: 'Nonagon', sides: 9 },
      { name: 'Decagon', sides: 10 },
    ];
    const chosen = rng.pick(shapes);
    const askAngles = rng.random() > 0.5;
    if (askAngles) {
      const deg = (chosen.sides - 2) * 180;
      const { options, correct } = shuffleWithCorrect(
        rng,
        `${deg}°`,
        [`${deg - 180}°`, `${deg + 180}°`, `${chosen.sides * 100}°`]
      );
      return {
        id,
        category: 'Geometry',
        q: `What is the sum of interior angles in a ${chosen.name.toLowerCase()}?`,
        options,
        correct,
      };
    }
    const others = rng.shuffle(shapes.filter((s) => s.sides !== chosen.sides)).slice(0, 3);
    const { options, correct } = shuffleWithCorrect(
      rng,
      String(chosen.sides),
      [String(others[0].sides), String(others[1].sides), String(others[2].sides)]
    );
    return {
      id,
      category: 'Geometry',
      q: `How many sides does a ${chosen.name.toLowerCase()} have?`,
      options,
      correct,
    };
  }

  if (mode === 4) {
    // Unit conversion / percentage
    const pct = rng.pick([10, 20, 25, 50]);
    const base = rng.randomInt(2, 16) * 20;
    const ans = (pct * base) / 100;
    const { options, correct } = shuffleWithCorrect(rng, String(ans), uniqueIntDistractors(rng, ans, 15, 2));
    return {
      id,
      category: 'Math Sprint',
      q: `What is ${pct}% of ${base}?`,
      options,
      correct,
    };
  }

  // Fact pair random draw
  const pair = rng.pick(FACT_PAIRS);
  const wrong = rng.shuffle(pair.pool).slice(0, 3);
  const { options, correct } = shuffleWithCorrect(rng, pair.answer, [wrong[0], wrong[1], wrong[2]]);
  return {
    id,
    category: pair.cat,
    q: pair.prompt,
    options,
    correct,
  };
}

export function createTriviaDeck(seedRng?: SeededRNG): { next(): TriviaQuestion } {
  const rng = seedRng ?? createRNG();
  const curatedPool = rng.shuffle(CURATED_TRIVIA);
  let curatedIdx = 0;
  let procCounter = 0;
  const seen = new Set<string>();

  return {
    next(): TriviaQuestion {
      // Mix curated and procedural while curated lasts; once exhausted, infinite procedural
      const useCurated = curatedIdx < curatedPool.length && (procCounter % 3 !== 2);
      if (useCurated) {
        const raw = curatedPool[curatedIdx++];
        const { options, correct } = shuffleWithCorrect(rng, raw.answer, raw.wrong);
        const id = `curated-trivia-${curatedIdx}`;
        seen.add(id);
        return { id, category: raw.category, q: raw.q, options, correct };
      }

      let candidate = buildProceduralTrivia(rng, procCounter++);
      while (seen.has(candidate.q)) {
        candidate = buildProceduralTrivia(rng, procCounter++);
      }
      seen.add(candidate.q);
      return candidate;
    },
  };
}

// ─── 2. Curated + Unlimited Procedural Comedy Trick Questions ────────────────

interface RawTrick {
  q: string;
  funnyWin: string;
  seriousTraps: [string, string, string];
}

const CURATED_TRICKS: RawTrick[] = [
  {
    q: 'Why did the tomato blush?',
    funnyWin: 'Because it saw the salad dressing!',
    seriousTraps: ['Excessive photosynthesis', 'Too much nitrogen in soil', 'Mild greenhouse sunburn'],
  },
  {
    q: 'How many months of the year have 28 days?',
    funnyWin: 'All 12 of them!',
    seriousTraps: ['Only February', 'Every leap year February', 'Just winter months'],
  },
  {
    q: 'What has 88 keys but cannot open a single door?',
    funnyWin: 'A grand piano!',
    seriousTraps: ['A master locksmith', 'An antique keyring', 'A broken keycard reader'],
  },
  {
    q: 'If you drop a yellow hat in the Red Sea, what does it become?',
    funnyWin: 'Wet!',
    seriousTraps: ['Orange', 'A maritime hazard', 'Property of the coast guard'],
  },
  {
    q: 'What gets wetter the more it dries?',
    funnyWin: 'A bath towel!',
    seriousTraps: ['A desert sponge', 'Atmospheric vapor', 'An umbrella in summer'],
  },
  {
    q: 'What goes up and never comes back down?',
    funnyWin: 'Your age!',
    seriousTraps: ['A weather balloon', 'High-altitude mist', 'Helium gas'],
  },
  {
    q: 'Which weighs more: a pound of bricks or a pound of feathers?',
    funnyWin: 'Neither — both weigh one pound!',
    seriousTraps: ['The dense bricks', 'The bulky feathers', 'It depends on altitude'],
  },
  {
    q: 'What has a neck, no head, and wears a cap?',
    funnyWin: 'A soda bottle!',
    seriousTraps: ['A headless scarecrow', 'A giraffe in sunglasses', 'A turtleneck sweater'],
  },
  {
    q: 'Why did the scarecrow win a prestigious award?',
    funnyWin: 'Because he was outstanding in his field!',
    seriousTraps: ['Superior bird-deterrent metrics', 'Best straw craftsmanship', 'Highest crop yield index'],
  },
  {
    q: 'What can you catch with your eyes closed, but never throw?',
    funnyWin: 'A cold!',
    seriousTraps: ['A foam frisbee', 'A rubber dodgeball', 'An invisible boomerang'],
  },
  {
    q: 'Which English word is spelled incorrectly in every single dictionary?',
    funnyWin: '"Incorrectly"!',
    seriousTraps: ['Misspelled', 'Pharaoh', 'Rhythm'],
  },
  {
    q: 'Before Mount Everest was discovered, what was the tallest mountain on Earth?',
    funnyWin: 'Still Mount Everest!',
    seriousTraps: ['K2 in Pakistan', 'Mount Kilimanjaro', 'Mont Blanc'],
  },
  {
    q: 'How many seconds are in a year?',
    funnyWin: '12 — January 2nd, February 2nd, March 2nd…!',
    seriousTraps: ['31,536,000 exact', '365 × 24 × 60', 'Approximately 3.15 × 10⁷'],
  },
  {
    q: 'What can travel around the whole world while staying in a corner?',
    funnyWin: 'A postage stamp!',
    seriousTraps: ['A geostationary satellite', 'A fiber-optic router', 'An international pilot'],
  },
  {
    q: 'What kind of room has no doors and no windows?',
    funnyWin: 'A mushroom!',
    seriousTraps: ['An underground bunker', 'An elevator shaft', 'A soundproof booth'],
  },
  {
    q: 'What breaks the exact moment you say its name?',
    funnyWin: 'Silence!',
    seriousTraps: ['Tempered glass', 'A fragile promise', 'High-frequency crystal'],
  },
  {
    q: 'Why don’t skeletons ever fight each other?',
    funnyWin: 'They don’t have the guts!',
    seriousTraps: ['Lack of muscular tissue', 'Mineral calcium deficiency', 'Strict truce policy'],
  },
  {
    q: 'What has hands and a face, yet cannot clap or smile?',
    funnyWin: 'A wall clock!',
    seriousTraps: ['A marble statue', 'A shy mannequin', 'A puppet with glued joints'],
  },
  {
    q: 'If a rooster lays an egg on a slanted barn roof, which way does it roll?',
    funnyWin: 'Roosters don’t lay eggs!',
    seriousTraps: ['Down the steeper slope', 'Toward the wind direction', 'Straight to the gutter'],
  },
  {
    q: 'How far can a fox walk into a forest?',
    funnyWin: 'Halfway — after that it’s walking out!',
    seriousTraps: ['Until sunset', 'Roughly 12 kilometers', 'To the edge of its territory'],
  },
  {
    q: 'What starts with T, ends with T, and has tea inside it?',
    funnyWin: 'A teapot!',
    seriousTraps: ['Transcript', 'Tent', 'Thermostat'],
  },
  {
    q: 'Which belt has zero waist size?',
    funnyWin: 'Orion’s Belt (or an asteroid belt)!',
    seriousTraps: ['A carpenter’s tool belt', 'A black karate belt', 'A conveyor belt'],
  },
];

function buildProceduralTrick(rng: SeededRNG, counter: number): TrickQuestion {
  const mode = counter % 4;
  const id = `proc-trick-${counter}-${rng.randomInt(100, 999)}`;

  if (mode === 0) {
    const startCount = rng.randomInt(7, 25);
    const gone = rng.randomInt(2, startCount - 2);
    const animal = rng.pick(['sheep', 'ducks', 'goldfish', 'llamas', 'chickens']);
    const funnyWin = `All ${gone} left — plus the rest ran away too! Wait, only the ${gone} remained!`;
    const { options, correct } = shuffleWithCorrect(rng, `Only the ${gone} that left — no wait, ${gone} stayed behind, wait… ALL except ${gone} means ${gone} left!`, [
      `Exactly ${startCount - gone} ${animal}`,
      `Zero — farmers can’t count ${animal}`,
      `${startCount + gone} after counting twice`,
    ]);
    void funnyWin;
    return {
      id,
      q: `A farmer has ${startCount} ${animal}. All except ${gone} wander away. How many remain on the farm?`,
      options: [
        options[0].startsWith('Only') ? `Just ${gone} ${animal}!` : options[0],
        options[1].startsWith('Only') ? `Just ${gone} ${animal}!` : options[1],
        options[2].startsWith('Only') ? `Just ${gone} ${animal}!` : options[2],
        options[3].startsWith('Only') ? `Just ${gone} ${animal}!` : options[3],
      ],
      winIdx: correct,
    };
  }

  if (mode === 1) {
    const mins = rng.randomInt(15, 45);
    const item = rng.pick(['muffins', 'tacos', 'pizzas', 'cookies', 'waffles']);
    const funny = `At 10x speed? They’d still just burn in 4 minutes!`;
    const { options, correct } = shuffleWithCorrect(rng, funny, [
      `${mins * 10} minutes by linear scaling`,
      `0.${mins} minutes in a convection oven`,
      `Exactly ${Math.round(mins / 10)} minutes`,
    ]);
    return {
      id,
      q: `If one oven bakes ${item} in ${mins} minutes, how fast do 10 ovens bake one batch of ${item}?`,
      options,
      winIdx: correct,
    };
  }

  if (mode === 2) {
    const runners = rng.randomInt(6, 20);
    const place = rng.randomInt(2, runners - 1);
    const ord = place === 2 ? '2nd' : place === 3 ? '3rd' : `${place}th`;
    const funny = `Still in ${ord} place — you passed them, not 1st!`;
    const { options, correct } = shuffleWithCorrect(rng, funny, [
      `Automatically ${place - 1}st place`,
      '1st place overall!',
      'Disqualified for drafting',
    ]);
    return {
      id,
      q: `You’re sprinting in a ${runners}-person race and overtake the person in ${ord} place. What place are you in now?`,
      options,
      winIdx: correct,
    };
  }

  const coinsA = rng.pick(['quarter', 'dollar coin', 'dime']);
  const sum = rng.randomInt(2, 9) * 10 + 5;
  const half = Math.floor(sum / 2);
  const funny = `Only ONE of them isn’t a ${coinsA} — the other one IS!`;
  const { options, correct } = shuffleWithCorrect(rng, funny, [
    `Two imaginary ${half}-cent coins`,
    'Impossible under federal mint rules',
    'A typo on the cash register',
  ]);
  return {
    id,
    q: `Two real coins add up to a mismatched riddle, and one of them is NOT a ${coinsA}. How?`,
    options,
    winIdx: correct,
  };
}

export function createTrickDeck(seedRng?: SeededRNG): { next(): TrickQuestion } {
  const rng = seedRng ?? createRNG();
  const curatedPool = rng.shuffle(CURATED_TRICKS);
  let idx = 0;
  let proc = 0;

  return {
    next(): TrickQuestion {
      if (idx < curatedPool.length && proc % 3 !== 2) {
        const raw = curatedPool[idx++];
        const { options, correct } = shuffleWithCorrect(rng, raw.funnyWin, raw.seriousTraps);
        return { id: `trick-${idx}`, q: raw.q, options, winIdx: correct };
      }
      return buildProceduralTrick(rng, proc++);
    },
  };
}

// ─── 3. Curated + Unlimited Procedural Emoji Mystery Riddles ─────────────────

interface RawEmoji {
  emojis: string;
  category: string;
  answer: string;
  wrong: [string, string, string];
}

const CURATED_EMOJIS: RawEmoji[] = [
  { emojis: '🧊 ☕', category: 'Drinks', answer: 'Iced Coffee', wrong: ['Cold Soup', 'Melting Ice', 'Hot Cocoa'] },
  { emojis: '🚀 🌕', category: 'Space', answer: 'Moon Landing', wrong: ['Alien Invasion', 'Night Launch', 'Solar Flare'] },
  { emojis: '🐱 🐟', category: 'Animals', answer: 'Catfish', wrong: ['Aquarium', 'Cat Food', 'Fish Hook'] },
  { emojis: '🌧️ 🌈', category: 'Weather', answer: 'Rainbow', wrong: ['Storm Cloud', 'Sun Shower', 'Snow Drift'] },
  { emojis: '🔥 🦊', category: 'Tech', answer: 'Firefox', wrong: ['Wildfire', 'Camp Fox', 'Lava Hound'] },
  { emojis: '⭐ ⚔️', category: 'Movies', answer: 'Star Wars', wrong: ['Space Knight', 'Meteor Duel', 'Laser Quest'] },
  { emojis: '🍎 🥧', category: 'Food', answer: 'Apple Pie', wrong: ['Fruit Salad', 'Baked Tart', 'Cider Mug'] },
  { emojis: '❄️ 👑', category: 'Movies', answer: 'Ice Queen', wrong: ['Winter Crown', 'Snow Kingdom', 'Frost Castle'] },
  { emojis: '🌙 🚶', category: 'Dance', answer: 'Moonwalk', wrong: ['Night Stroll', 'Sleepwalker', 'Star Step'] },
  { emojis: '🌞 🌸', category: 'Nature', answer: 'Sunflower', wrong: ['Spring Day', 'Bright Petal', 'Solar Garden'] },
  { emojis: '🕷️ 🧑', category: 'Heroes', answer: 'Spider-Man', wrong: ['Bug Catcher', 'Web Designer', 'Forest Scout'] },
  { emojis: '⚡ 🚗', category: 'Auto', answer: 'Electric Car', wrong: ['Turbo Truck', 'Speed Boat', 'Storm Taxi'] },
  { emojis: '🍿 🎬', category: 'Events', answer: 'Movie Night', wrong: ['Snack Time', 'Stage Play', 'Circus Tent'] },
  { emojis: '🏖️ 🏐', category: 'Sports', answer: 'Beach Volleyball', wrong: ['Sand Castle', 'Water Polo', 'Tennis Match'] },
  { emojis: '🍯 🐝', category: 'Nature', answer: 'Honeybee', wrong: ['Sugar Wasp', 'Sweet Garden', 'Flower Jar'] },
  { emojis: '👻 🏠', category: 'Spooky', answer: 'Haunted House', wrong: ['Empty Attic', 'Ghost Ship', 'Brick Mansion'] },
  { emojis: '🥞 🍁', category: 'Breakfast', answer: 'Pancakes & Maple Syrup', wrong: ['Autumn Leaves', 'French Toast', 'Waffle Cone'] },
  { emojis: '👑 🦁', category: 'Movies', answer: 'The Lion King', wrong: ['Jungle Crown', 'Royal Tiger', 'Safari Prince'] },
  { emojis: '🏀 👟', category: 'Gear', answer: 'Basketball Shoes', wrong: ['Running Track', 'Gym Bag', 'Soccer Cleats'] },
  { emojis: '⏰ 💣', category: 'Action', answer: 'Time Bomb', wrong: ['Alarm Clock', 'Loud Wakeup', 'Fuse Box'] },
  { emojis: '🍫 🥛', category: 'Drinks', answer: 'Chocolate Milk', wrong: ['Candy Bar', 'Vanilla Shake', 'Cocoa Bean'] },
  { emojis: '🚢 🧊', category: 'History', answer: 'Titanic', wrong: ['Arctic Cruise', 'Fishing Boat', 'Polar Express'] },
  { emojis: '🌵 💧', category: 'Nature', answer: 'Desert Oasis', wrong: ['Rain Forest', 'Green Garden', 'Mountain Stream'] },
  { emojis: '🧙‍♂️ 💍', category: 'Fantasy', answer: 'Lord of the Rings', wrong: ['Magic Wand', 'Royal Wizard', 'Golden Crown'] },
];

const ADJ_EMOJIS: Array<{ emoji: string; word: string }> = [
  { emoji: '🔥', word: 'Fire' },
  { emoji: '❄️', word: 'Ice' },
  { emoji: '⚡', word: 'Electric' },
  { emoji: '🌟', word: 'Star' },
  { emoji: '🌈', word: 'Rainbow' },
  { emoji: '🌑', word: 'Shadow' },
  { emoji: '🪙', word: 'Golden' },
  { emoji: '💎', word: 'Crystal' },
];

const NOUN_EMOJIS: Array<{ emoji: string; word: string }> = [
  { emoji: '🐉', word: 'Dragon' },
  { emoji: '🚀', word: 'Rocket' },
  { emoji: '🛡️', word: 'Shield' },
  { emoji: '⚔️', word: 'Sword' },
  { emoji: '🏰', word: 'Castle' },
  { emoji: '🦊', word: 'Fox' },
  { emoji: '🤖', word: 'Robot' },
  { emoji: '🎸', word: 'Guitar' },
];

function buildProceduralEmoji(rng: SeededRNG, counter: number): EmojiRiddle {
  const adj = rng.pick(ADJ_EMOJIS);
  const noun = rng.pick(NOUN_EMOJIS);
  const answer = `${adj.word} ${noun.word}`;

  const wrongSet = new Set<string>();
  let guard = 0;
  while (wrongSet.size < 3 && guard < 50) {
    guard++;
    const a2 = rng.pick(ADJ_EMOJIS);
    const n2 = rng.pick(NOUN_EMOJIS);
    const candidate = `${a2.word} ${n2.word}`;
    if (candidate !== answer) wrongSet.add(candidate);
  }
  const wrongArr = Array.from(wrongSet);
  const { options } = shuffleWithCorrect(rng, answer, [wrongArr[0], wrongArr[1], wrongArr[2]]);

  return {
    id: `proc-emoji-${counter}-${rng.randomInt(100, 999)}`,
    emojis: `${adj.emoji} ${noun.emoji}`,
    category: 'Combo Riddle',
    answer,
    options,
  };
}

export function createEmojiDeck(seedRng?: SeededRNG): { next(): EmojiRiddle } {
  const rng = seedRng ?? createRNG();
  const curatedPool = rng.shuffle(CURATED_EMOJIS);
  let idx = 0;
  let proc = 0;
  const seenAnswers = new Set<string>();

  return {
    next(): EmojiRiddle {
      if (idx < curatedPool.length && proc % 3 !== 2) {
        const raw = curatedPool[idx++];
        const { options } = shuffleWithCorrect(rng, raw.answer, raw.wrong);
        seenAnswers.add(raw.answer);
        return {
          id: `emoji-${idx}`,
          emojis: raw.emojis,
          category: raw.category,
          answer: raw.answer,
          options,
        };
      }
      let nextRiddle = buildProceduralEmoji(rng, proc++);
      while (seenAnswers.has(nextRiddle.answer) && seenAnswers.size < ADJ_EMOJIS.length * NOUN_EMOJIS.length) {
        nextRiddle = buildProceduralEmoji(rng, proc++);
      }
      seenAnswers.add(nextRiddle.answer);
      return nextRiddle;
    },
  };
}

// ─── 4. Procedural Word Hunter Boards ────────────────────────────────────────

const WORD_CLUSTERS: Array<{ theme: string; words: string[] }> = [
  { theme: 'Arcade Heroes', words: ['GAME', 'LOOP', 'PLAY', 'GOLD', 'HERO', 'STAR', 'FIRE', 'JUMP', 'FAST', 'WIN'] },
  { theme: 'Space Voyage', words: ['STAR', 'MOON', 'MARS', 'NOVA', 'ORBIT', 'COMET', 'SUN', 'VOID', 'SHIP', 'BEAM'] },
  { theme: 'Ocean Reef', words: ['WAVE', 'FISH', 'CORAL', 'SHIP', 'TIDE', 'REEF', 'SEAL', 'DEEP', 'BLUE', 'SWIM'] },
  { theme: 'Castle Quest', words: ['KING', 'GOLD', 'FORT', 'RING', 'SWORD', 'CAST', 'GATE', 'CROWN', 'HERO', 'WALL'] },
  { theme: 'Jungle Wild', words: ['TREE', 'VINE', 'LEAF', 'LION', 'BEAR', 'FROG', 'BIRD', 'RAIN', 'WILD', 'PATH'] },
  { theme: 'Cyber Grid', words: ['CODE', 'DATA', 'NODE', 'BYTE', 'NEON', 'CHIP', 'LINK', 'PING', 'PORT', 'DISK'] },
];

export function generateWordBoard(seedRng?: SeededRNG): WordBoard {
  const rng = seedRng ?? createRNG();
  const cluster = rng.pick(WORD_CLUSTERS);
  const chosenWords = rng.shuffle(cluster.words).slice(0, 4);

  const letterSet: string[] = [];
  for (const word of chosenWords) {
    for (const ch of word) {
      if (letterSet.length < 16) {
        letterSet.push(ch);
      }
    }
  }

  const fillers = 'AEIOURSTLNCDMPBG';
  while (letterSet.length < 16) {
    letterSet.push(fillers[rng.randomInt(0, fillers.length - 1)]);
  }

  return {
    id: `wordboard-${rng.randomInt(1000, 9999)}`,
    theme: cluster.theme,
    letters: rng.shuffle(letterSet),
    validWords: cluster.words,
  };
}

// ─── 5. Procedural Logic Lock Vault Combinations ──────────────────────────────

function clueForDigit(rng: SeededRNG, digit: number, index: number, prevDigit?: number): string {
  const parity = digit % 2 === 0 ? 'EVEN' : 'ODD';
  const band = digit < 5 ? 'less than 5 (< 5)' : '5 or greater (>= 5)';

  if (index === 0) {
    return `Dial 1: ${parity} number, ${band}`;
  }
  if (index === 1 && prevDigit !== undefined) {
    const diff = digit - prevDigit;
    const rel =
      diff === 0
        ? 'equal to Dial 1'
        : diff > 0
          ? `exactly ${diff} higher than Dial 1`
          : `exactly ${Math.abs(diff)} lower than Dial 1`;
    return `Dial 2: ${parity}, ${rel}`;
  }
  const triple =
    digit === 0
      ? 'Zero (0)'
      : digit === 1 || digit === 2 || digit === 3 || digit === 5 || digit === 7
        ? `${parity} prime number, ${band}`
        : `${parity} composite number, ${band}`;
  return `Dial 3: ${triple}`;
}

export function generateLogicLockPuzzle(seedRng?: SeededRNG): LogicLockPuzzle {
  const rng = seedRng ?? createRNG();
  const d0 = rng.randomInt(0, 9);
  const d1 = rng.randomInt(0, 9);
  const d2 = rng.randomInt(0, 9);

  return {
    id: `vault-${d0}${d1}${d2}-${rng.randomInt(100, 999)}`,
    combo: [d0, d1, d2],
    clues: [
      clueForDigit(rng, d0, 0),
      clueForDigit(rng, d1, 1, d0),
      clueForDigit(rng, d2, 2, d1),
    ],
  };
}
