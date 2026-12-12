import { CHAPTERS } from '../config/gameConfig.js';
import progressManager from './ProgressManager.js';

/**
 * Cringeverse StoryManager:
 * The Skibidi Chaos Lord stole the Emotion Crystals and infected Monster World with brain rot.
 * Bloby, Grumbo & Zippy (with P1 controlling Emotions and P2 controlling Body) must save the Cringeverse!
 */
class StoryManager {
  getChapters() {
    return CHAPTERS;
  }

  getChapter(chapterId) {
    return CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
  }

  getIntroDialogue(chapterId, characterId) {
    const hero = this.formatHeroName(characterId);
    const heroLine =
      characterId === 'bloby'
        ? 'Bloby: "Bro, we are NOT ready for this. Wait—why is that tree whispering memes?!"'
        : characterId === 'grumbo'
        ? 'Grumbo: "Bro, we are NOT ready for this. Also P1, stop making me Cry near the rocks!"'
        : 'Zippy: "Bro, we are NOT ready for this—WAIT YES I AM, zero chill mode activated!"';

    const stories = {
      1: [
        {
          speaker: 'Welcome to the CRINGEVERSE!',
          text: 'The Skibidi Chaos Lord stole the Emotion Crystals! Now trees talk nonsense, toilets glow magically, and gravity acts like it has no Wi-Fi!'
        },
        {
          speaker: hero,
          text: heroLine
        },
        {
          speaker: 'Ch.1 — Fantasy Island Mystery',
          text: 'P1 controls Emotions (1–5) & P2 controls the Body! Two brains, one monster—unlock sky bridges and stop Cloud Cracker!'
        }
      ],
      2: [
        {
          speaker: 'Ch.2 — The Great Candy Chaos',
          text: 'Candy mountains are dancing! Sugar Scrambler drank 47 energy sodas and locked the gates behind Emotion puzzles!'
        },
        {
          speaker: hero,
          text: `${hero}: "Pro tip: switch to Scared (3/C) to reveal secret sugar clouds! Do NOT tell Grumbo I jumped at a marshmallow."`
        }
      ],
      3: [
        {
          speaker: 'Ch.3 — Volcano of Lost Energy',
          text: 'Even the lava toilets are bubbling! Ember Golem is stuck in eternal Angry mode because nobody gave him Sad cooling steam!'
        },
        {
          speaker: hero,
          text: `${hero}: "Use Sad (4/V) to cool lava vents and Angry (1/Z) + Special Ability to smash rock walls!"`
        }
      ],
      4: [
        {
          speaker: 'Ch.4 — The Sleeping Forest',
          text: 'The Skibidi Chaos Lord’s lieutenant, Glitch Keeper, tried to delete Sad and Scared! Uniting all 5 emotions is our final test!'
        },
        {
          speaker: hero,
          text: `${hero}: "Let us lock in, P1 & P2! Awaken the 4 Harmony Shrines and restore sanity to the Cringeverse!"`
        }
      ]
    };
    return stories[chapterId] || stories[1];
  }

  getBossIntroDialogue(chapterId) {
    const intros = {
      1: {
        speaker: 'Cloud Cracker',
        text: '"Skill issue detected! You cannot touch my Emotion Crystal unless P1 cracks my glowing Shield!"'
      },
      2: {
        speaker: 'Sugar Scrambler',
        text: '"MY BRAIN HAS ZERO CHILL! Match my shield emotion or get bounced into next Tuesday!"'
      },
      3: {
        speaker: 'Ember Golem',
        text: '"WHO UNPLUGGED MY FAN?! Match my shield emotion so P2 can cool me down!"'
      },
      4: {
        speaker: 'Skibidi Glitch Keeper',
        text: '"All your feelings belong to the Cringeverse now! Survive all 5 emotions if you dare!"'
      }
    };
    return intros[chapterId] || intros[1];
  }

  getBossDefeatDialogue(chapterId) {
    const outros = {
      1: {
        speaker: 'Cloud Cracker',
        text: '"NAHHH! That was personal. Fine, take the Sky Shard—WE COOKED!"'
      },
      2: {
        speaker: 'Sugar Scrambler',
        text: '"ABSOLUTE CINEMA! My sugar rush is cured! Grab the Sweet Shard of Wonder!"'
      },
      3: {
        speaker: 'Ember Golem',
        text: '"Ahhh, crisp Wi-Fi gravity again! Take the Flame Shard of Courage, legends!"'
      },
      4: {
        speaker: 'Skibidi Glitch Keeper',
        text: '"Okay, you two actually cooked. Sanity restored—claim the Heart Shard of Harmony!"'
      }
    };
    return outros[chapterId] || outros[1];
  }

  getEndingDialogue(characterId) {
    const hero = this.formatHeroName(characterId);
    const heroLine =
      characterId === 'bloby'
        ? 'Bloby: "WE COOKED! Even the haunted toilets went back to normal! Every emotion made us unstoppable!"'
        : characterId === 'grumbo'
        ? 'Grumbo: "Not gonna lie, P1 & P2 actually shared one braincell and saved the Cringeverse. Respect!"'
        : 'Zippy: "Zero chill, 100% teamwork! Skibidi Chaos Lord is banished and Emotionia is thriving!"';

    return [
      {
        speaker: 'ABSOLUTE CINEMA — CORE RESTORED!',
        text: 'All Emotion Crystals reunite! The trees stop posting cringe, gravity reconnects to 5G Wi-Fi, and Emotionia shines!'
      },
      {
        speaker: hero,
        text: heroLine
      },
      {
        speaker: 'Bloby, Grumbo & Zippy',
        text: 'Thank you for playing Emotion Monster! Two players, one monster, endless laughs!'
      }
    ];
  }

  getPostCreditsDialogue() {
    return {
      speaker: 'Post-Credits — Mysterious Toilet Portal',
      text: 'Wait... why is that golden toilet humming?! It leads straight into Unlimited Adventure Mode for infinite chaos!'
    };
  }

  formatHeroName(id) {
    if (id === 'grumbo') return 'Grumbo';
    if (id === 'zippy') return 'Zippy';
    return 'Bloby';
  }

  markChapterComplete(chapterId, missionIds) {
    progressManager.completeChapter(chapterId, missionIds);
  }
}

export const storyManager = new StoryManager();
export default storyManager;
