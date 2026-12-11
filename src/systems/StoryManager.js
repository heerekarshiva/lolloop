import { CHAPTERS } from '../config/gameConfig.js';
import progressManager from './ProgressManager.js';

/**
 * StoryManager provides enriched narrative chapters, character-specific banter,
 * Boss pre-fight & post-fight story beats, and the Emotion Core ending sequence.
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
    const heroQuip =
      characterId === 'bloby'
        ? 'Bloby: "Wait—Player 1 controls my feelings and Player 2 controls my feet?! Let us bounce to the rescue!"'
        : characterId === 'grumbo'
        ? 'Grumbo: "Hmph! Nobody shatters Emotionia on my watch! P1, give me some Angry power when we see gates!"'
        : 'Zippy: "Double-jump boots laced! Lightning Dash charged! Let us race across all four realms!"';

    const stories = {
      1: [
        {
          speaker: 'Prologue — The Shattered Core',
          text: 'A sudden Glitch Storm cracked the magical Emotion Core, scattering its four Shards across Emotionia!'
        },
        {
          speaker: hero,
          text: heroQuip
        },
        {
          speaker: 'Chapter 1: Fantasy Island Mystery',
          text: 'Cloud Cracker is hoarding the Sky Shard above the floating castles. P1: Use keys 1–5 (or click Emotions) to unlock sky bridges!'
        }
      ],
      2: [
        {
          speaker: 'Chapter 2: The Great Candy Chaos',
          text: 'Sugar Scrambler swallowed an entire barrel of Excited Fizz-Drops and scrambled every candy bridge!'
        },
        {
          speaker: hero,
          text: `${hero}: "Whoa! Remember—switching to Scared (3/C) reveals hidden secret sugar-cloud routes for bonus Stars!"`
        }
      ],
      3: [
        {
          speaker: 'Chapter 3: Volcano of Lost Energy',
          text: 'Ember Golem is not evil—he is stuck overheating because the ancient cooling vents locked shut!'
        },
        {
          speaker: hero,
          text: `${hero}: "Time for teamwork! P1 switches to Sad (4/V) to cool lava vents into steam jumps, and Angry (1/Z) + Ability shatters rock blocks!"`
        }
      ],
      4: [
        {
          speaker: 'Chapter 4: The Sleeping Forest',
          text: 'The Glitch Keeper tried to delete Sad and Scared forever, putting the entire Magical Forest into a colorless sleep!'
        },
        {
          speaker: hero,
          text: `${hero}: "Only all five emotions working together can awaken the four Harmony Shrines and restore the final Shard!"`
        }
      ]
    };
    return stories[chapterId] || stories[1];
  }

  getBossIntroDialogue(chapterId) {
    const intros = {
      1: {
        speaker: 'Cloud Cracker',
        text: '"Thunder and fluff! You will never touch my Sky Shard unless Player 1 cracks my Emotion Shield!"'
      },
      2: {
        speaker: 'Sugar Scrambler',
        text: '"WHEEE! Too much sugar! Catch me if you can—match my glowing shield emotion to dizzy me!"'
      },
      3: {
        speaker: 'Ember Golem',
        text: '"ROOOAR! SO HOT! Cool my shield with the matching Emotion so I can finally calm down!"'
      },
      4: {
        speaker: 'The Glitch Keeper',
        text: '"Emotions are messy bugs! Let us see if your two-player bond can survive all five feelings!"'
      }
    };
    return intros[chapterId] || intros[1];
  }

  getBossDefeatDialogue(chapterId) {
    const outros = {
      1: {
        speaker: 'Cloud Cracker',
        text: '"Okay, okay! Sharing the sky actually feels nice! Take the Sky Shard of Joy!"'
      },
      2: {
        speaker: 'Sugar Scrambler',
        text: '"Whew... sugar crash! Thanks for balancing my feelings—here is the Sweet Shard of Wonder!"'
      },
      3: {
        speaker: 'Ember Golem',
        text: '"Ahhhh... cool steam! Thank you, friends! Please take the Flame Shard of Courage!"'
      },
      4: {
        speaker: 'The Glitch Keeper',
        text: '"I see now... joy, anger, fear, sadness, and excitement all belong together. Take the Heart Shard of Harmony!"'
      }
    };
    return outros[chapterId] || outros[1];
  }

  getEndingDialogue(characterId) {
    const hero = this.formatHeroName(characterId);
    const heroLine =
      characterId === 'bloby'
        ? 'Bloby: "Even Sad tears and Scared shivers helped save our home! Every single feeling makes us bounce higher!"'
        : characterId === 'grumbo'
        ? 'Grumbo: "Turns out real strength is knowing when to smash—and when to care. Best team ever!"'
        : 'Zippy: "Four Shards, five emotions, and two unstoppable players! Emotionia shines brighter than ever!"';

    return [
      {
        speaker: 'The Reunited Emotion Core',
        text: 'All four Shards lock into place! A golden wave sweeps across Fantasy Island, Candy World, Lava World, and the Magical Forest!'
      },
      {
        speaker: hero,
        text: heroLine
      },
      {
        speaker: 'Bloby, Grumbo & Zippy',
        text: 'Thank you, Player 1 & Player 2, for restoring harmony to Emotionia!'
      }
    ];
  }

  getPostCreditsDialogue() {
    return {
      speaker: 'Post-Credits — The Endless Sky Rift',
      text: 'Wait... the restored Emotion Core just opened an Infinite Rainbow Portal! Jump into Unlimited Adventure Mode to test your teamwork forever!'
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
