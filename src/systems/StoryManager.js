import { CHAPTERS } from '../config/gameConfig.js';
import progressManager from './ProgressManager.js';

/**
 * StoryManager provides narrative dialogue, chapter metadata,
 * Emotion Core fragment lore, and post-victory dialogue per character.
 */
class StoryManager {
  getChapters() {
    return CHAPTERS;
  }

  getChapter(chapterId) {
    return CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
  }

  getIntroDialogue(chapterId, characterId) {
    const chapter = this.getChapter(chapterId);
    const intros = {
      1: [
        {
          speaker: 'Emotion Core',
          text: 'The Emotion Core shattered across four realms! Only P1 (Emotions) and P2 (Movement) together can restore Emotionia.'
        },
        {
          speaker: this.formatHeroName(characterId),
          text:
            characterId === 'bloby'
              ? 'Boing-boing! My Super Bounce is ready! P1, change my emotions with keys 1-5 to unlock sky bridges!'
              : characterId === 'grumbo'
              ? 'Grumbo smash! Use my Mega Smash (Shift/E) and match emotions on switches to reach Cloud Cracker!'
              : 'Zoom-zoom! Double jump and Lightning Dash ready! Let us grab the Sky Shard from Cloud Cracker!'
        }
      ],
      2: [
        {
          speaker: chapter.title,
          text: 'Candy World is spinning out of control! Match the Emotion Gates and use Scared (3/C) to uncover secret sugar clouds!'
        }
      ],
      3: [
        {
          speaker: chapter.title,
          text: 'Volcanic heat blocks the path! Switch to Sad (4/V) to cool lava vents and Angry (1/Z) to power ancient rune locks!'
        }
      ],
      4: [
        {
          speaker: chapter.title,
          text: 'The Glitch Keeper guards the final shard! Use Scared (3/C) to reveal hidden forest paths and unite all five emotions!'
        }
      ]
    };
    return intros[chapterId] || intros[1];
  }

  getEndingDialogue(characterId) {
    const hero = this.formatHeroName(characterId);
    const heroLine =
      characterId === 'bloby'
        ? 'Bloby: "Even Sad and Scared helped us save the day! Every feeling makes us bounce higher!"'
        : characterId === 'grumbo'
        ? 'Grumbo: "Turns out true strength is caring about every emotion—even the quiet ones!"'
        : 'Zippy: "Five emotions, four worlds, and one unstoppable team! Ready for Unlimited Adventures?"';

    return [
      {
        speaker: 'The Emotion Core',
        text: 'All four fragments unite in a radiant burst! Joy, Anger, Fear, Sadness, and Excitement shine in harmony once more.'
      },
      {
        speaker: hero,
        text: heroLine
      },
      {
        speaker: 'Bloby, Grumbo & Zippy',
        text: 'Emotionia is saved! Thank you for playing together as Player 1 and Player 2!'
      }
    ];
  }

  getPostCreditsDialogue() {
    return {
      speaker: 'Mysterious Portal',
      text: 'Wait... an endless rift has opened above Emotionia! Unlimited Adventure Mode awaits for infinite challenges and high scores!'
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
