import { describe, it, expect } from 'vitest';
import { createRNG } from '../../lib/engine/rng';
import {
  createTriviaDeck,
  createTrickDeck,
  createEmojiDeck,
  generateWordBoard,
  generateLogicLockPuzzle,
} from '../../lib/questions/generator';

describe('unlimited question generators', () => {
  it('createTriviaDeck generates 120 unique random questions with valid 4 options', () => {
    const deck = createTriviaDeck(createRNG(101));
    const seen = new Set<string>();
    for (let i = 0; i < 120; i++) {
      const q = deck.next();
      expect(q.options).toHaveLength(4);
      expect(q.correct).toBeGreaterThanOrEqual(0);
      expect(q.correct).toBeLessThan(4);
      expect(seen.has(q.q)).toBe(false);
      seen.add(q.q);
    }
  });

  it('createTrickDeck generates 60+ random trick questions with valid winIdx', () => {
    const deck = createTrickDeck(createRNG(202));
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const t = deck.next();
      expect(t.options).toHaveLength(4);
      expect(t.winIdx).toBeGreaterThanOrEqual(0);
      expect(t.winIdx).toBeLessThan(4);
      seen.add(t.q);
    }
    expect(seen.size).toBeGreaterThanOrEqual(50);
  });

  it('createEmojiDeck generates 60 random riddles where options contain the answer', () => {
    const deck = createEmojiDeck(createRNG(303));
    for (let i = 0; i < 60; i++) {
      const r = deck.next();
      expect(r.options).toHaveLength(4);
      expect(r.options).toContain(r.answer);
    }
  });

  it('generateWordBoard returns 16 letters and valid discoverable words', () => {
    const board = generateWordBoard(createRNG(404));
    expect(board.letters).toHaveLength(16);
    expect(board.validWords.length).toBeGreaterThanOrEqual(6);
  });

  it('generateLogicLockPuzzle creates 3 digits in 0..9 with 3 clues', () => {
    const puzzle = generateLogicLockPuzzle(createRNG(505));
    expect(puzzle.combo).toHaveLength(3);
    expect(puzzle.clues).toHaveLength(3);
    for (const d of puzzle.combo) {
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(9);
    }
  });
});
