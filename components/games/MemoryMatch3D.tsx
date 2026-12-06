'use client';

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import GameShell, { GameShellContext } from '@/components/game/GameShell';
import { createGameScene, type SceneContext } from '@/lib/engine/scene';
import { createFSM } from '@/lib/engine/fsm';
import { createRNG } from '@/lib/engine/rng';
import { screenShake, hitStop } from '@/lib/engine/vfx';
import { loadCharacter, type LoadedCharacter } from '@/lib/characters';
import { sound } from '@/lib/sound';

interface Props {
  onDone: (score: number) => void;
}

type MatchState = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameover' | 'results';
type MatchEvent = 'READY' | 'START' | 'PAUSE' | 'RESUME' | 'FINISH' | 'SHOW_RESULTS' | 'RESET';

const ICONS = ['💎', '⭐', '🪙', '🎲', '❤️', '👑', '🔥', '⚡'];

interface CardData {
  id: number;
  icon: string;
  isFlipped: boolean;
  isMatched: boolean;
}

function buildShuffledDeck(): CardData[] {
  const rng = createRNG();
  return rng.shuffle([...ICONS, ...ICONS]).map((icon, id) => ({
    id,
    icon,
    isFlipped: false,
    isMatched: false,
  }));
}

function MemoryMatchInner({ onDone }: Props) {
  const shell = useContext(GameShellContext);
  const hostRef = useRef<HTMLDivElement>(null);

  const [cards, setCards] = useState<CardData[]>(buildShuffledDeck);
  const [moves, setMoves] = useState(0);
  const [matches, setMatches] = useState(0);
  const [locked, setLocked] = useState(false);
  const [matchState, setMatchState] = useState<MatchState>('menu');

  const fsmRef = useRef(
    createFSM<MatchState, MatchEvent>({
      initial: 'menu',
      transitions: {
        menu: { READY: 'countdown', START: 'playing' },
        countdown: { START: 'playing', RESET: 'menu' },
        playing: { PAUSE: 'paused', FINISH: 'gameover', RESET: 'countdown' },
        paused: { RESUME: 'playing', FINISH: 'gameover', RESET: 'countdown' },
        gameover: { SHOW_RESULTS: 'results', RESET: 'countdown' },
        results: { RESET: 'countdown' },
      },
    })
  );

  const rtRef = useRef<{
    ctx: SceneContext | null;
    ember: LoadedCharacter | null;
    crystals: THREE.Mesh[];
    cards: CardData[];
    selected: number[];
    moves: number;
    matches: number;
    disposed: boolean;
    flipTimeout: ReturnType<typeof setTimeout> | null;
    endTimeout: ReturnType<typeof setTimeout> | null;
  }>({
    ctx: null,
    ember: null,
    crystals: [],
    cards: [],
    selected: [],
    moves: 0,
    matches: 0,
    disposed: false,
    flipTimeout: null,
    endTimeout: null,
  });

  // Sync initial cards ref
  useEffect(() => {
    if (rtRef.current.cards.length === 0) {
      rtRef.current.cards = cards;
    }
  }, [cards]);

  const resetMatch = useCallback(() => {
    const rt = rtRef.current;
    if (rt.flipTimeout) {
      clearTimeout(rt.flipTimeout);
      rt.flipTimeout = null;
    }
    if (rt.endTimeout) {
      clearTimeout(rt.endTimeout);
      rt.endTimeout = null;
    }
    const fresh = buildShuffledDeck();
    rt.cards = fresh;
    rt.selected = [];
    rt.moves = 0;
    rt.matches = 0;
    rt.ember?.controller.play('idle');
    setCards(fresh);
    setMoves(0);
    setMatches(0);
    setLocked(false);
  }, []);

  // Sync GameShell phase
  useEffect(() => {
    const fsm = fsmRef.current;
    if (!shell) return;
    if (shell.phase === 'countdown') {
      if (fsm.state === 'menu') fsm.send('READY');
      else if (fsm.state !== 'countdown') {
        fsm.send('RESET');
        resetMatch();
      }
      setMatchState(fsm.state);
    } else if (shell.phase === 'playing') {
      if (fsm.state === 'countdown' || fsm.state === 'menu') fsm.send('START');
      else if (fsm.state === 'paused') fsm.send('RESUME');
      setMatchState(fsm.state);
    } else if (shell.phase === 'paused') {
      fsm.send('PAUSE');
      setMatchState(fsm.state);
    } else if (shell.phase === 'gameover') {
      fsm.send('FINISH');
      setMatchState(fsm.state);
    } else if (shell.phase === 'results') {
      fsm.send('SHOW_RESULTS');
      setMatchState(fsm.state);
    }
  }, [shell?.phase, shell, resetMatch]);

  const flipCard = (index: number) => {
    const rt = rtRef.current;
    if (
      fsmRef.current.state !== 'playing' ||
      locked ||
      rt.selected.length >= 2 ||
      rt.cards[index]?.isFlipped ||
      rt.cards[index]?.isMatched
    ) {
      return;
    }

    sound.playTap();
    const nextCards = rt.cards.map((c, i) => (i === index ? { ...c, isFlipped: true } : c));
    rt.cards = nextCards;
    rt.selected = [...rt.selected, index];
    setCards(nextCards);

    if (rt.selected.length === 2) {
      setLocked(true);
      rt.moves += 1;
      const moveCount = rt.moves;
      setMoves(moveCount);

      const [first, second] = rt.selected;
      const isMatch = nextCards[first].icon === nextCards[second].icon;

      if (isMatch) {
        rt.flipTimeout = setTimeout(() => {
          if (rt.disposed) return;
          sound.playScore();
          rt.ember?.controller.play('jump');
          rt.ctx?.vfx.emit({
            position: new THREE.Vector3(0, 0.8, 0),
            count: 22,
            color: [0x22c55e, 0xffb800],
            speed: 4.5,
            lifetime: 0.7,
          });

          const matchedCards = rt.cards.map((c, i) =>
            i === first || i === second ? { ...c, isMatched: true } : c
          );
          rt.cards = matchedCards;
          rt.selected = [];
          rt.matches += 1;
          const totalMatches = rt.matches;

          setCards(matchedCards);
          setMatches(totalMatches);
          setLocked(false);

          const liveScore = Math.max(100, Math.min(1000, 1000 - Math.max(0, moveCount - 8) * 35));
          shell?.setScore(liveScore);

          if (totalMatches === ICONS.length) {
            sound.playWin();
            rt.ember?.controller.play('win');
            fsmRef.current.send('FINISH');
            setMatchState(fsmRef.current.state);
            void hitStop(40);
            rt.ctx?.vfx.emit({
              position: new THREE.Vector3(0, 1.2, 0),
              count: 55,
              color: [0xffb800, 0x38bdf8, 0xec4899],
              speed: 6.5,
              lifetime: 1.2,
            });
            rt.endTimeout = setTimeout(() => {
              if (!rt.disposed) {
                shell?.endGame(liveScore, true);
                onDone(liveScore);
              }
            }, 900);
          }
        }, 420);
      } else {
        rt.flipTimeout = setTimeout(() => {
          if (rt.disposed) return;
          sound.playHit();
          rt.ember?.controller.play('hit');
          if (rt.ctx) screenShake(rt.ctx.camera, 0.14, 180);

          const resetCards = rt.cards.map((c, i) =>
            i === first || i === second ? { ...c, isFlipped: false } : c
          );
          rt.cards = resetCards;
          rt.selected = [];
          setCards(resetCards);
          setLocked(false);
        }, 780);
      }
    }
  };

  // 3D Scene setup
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const rt = rtRef.current;
    rt.disposed = false;
    const rng = createRNG(2026);

    const setup = async () => {
      const ctx = await createGameScene({
        container,
        preset: 'space',
        cameraPos: [0, 1.8, 10.5],
        cameraTarget: [0, 0.4, 0],
        onUpdate(dt, state) {
          rt.ember?.update(dt);
          rt.crystals.forEach((c, idx) => {
            c.rotation.y += dt * (0.4 + (idx % 3) * 0.2);
            c.rotation.x += dt * 0.25;
            c.position.y += Math.sin(state.time * 1.4 + idx) * dt * 0.2;
          });
        },
      });

      if (rt.disposed) {
        ctx.dispose();
        return;
      }
      rt.ctx = ctx;

      // Floating cosmos crystals backdrop
      const palette = [0x6366f1, 0x8b5cf6, 0xec4899, 0x06b6d4];
      const crystals: THREE.Mesh[] = [];
      for (let i = 0; i < 18; i++) {
        const mesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(rng.randomFloat(0.28, 0.65)),
          new THREE.MeshStandardMaterial({
            color: palette[i % palette.length],
            emissive: palette[i % palette.length],
            emissiveIntensity: 0.25,
            roughness: 0.2,
            metalness: 0.75,
          })
        );
        mesh.position.set(
          rng.randomFloat(-7.5, 7.5),
          rng.randomFloat(-3.5, 4.5),
          rng.randomFloat(-8, -2)
        );
        ctx.scene.add(mesh);
        crystals.push(mesh);
      }
      rt.crystals = crystals;

      // Ember mascot cheerleader on stage left
      const ember = await loadCharacter('ember', 0.9);
      if (rt.disposed) {
        ember.dispose();
        return;
      }
      ember.group.position.set(-4.3, -1.2, 1.0);
      ember.group.rotation.y = Math.PI / 4;
      ctx.scene.add(ember.group);
      rt.ember = ember;

      shell?.setLoadingDone();
    };

    void setup();

    return () => {
      rt.disposed = true;
      if (rt.flipTimeout) clearTimeout(rt.flipTimeout);
      if (rt.endTimeout) clearTimeout(rt.endTimeout);
      rt.ember?.dispose();
      rt.ctx?.dispose();
      rt.ctx = null;
    };
  }, [shell]);

  return (
    <div className="relative w-full h-[540px] rounded-3xl overflow-hidden bg-black select-none">
      <div ref={hostRef} className="w-full h-full" />

      {/* Match Progress Pill */}
      <div className="absolute top-16 inset-x-4 flex justify-center gap-3 pointer-events-none">
        <div className="bg-black/65 backdrop-blur px-4 py-1.5 rounded-full border border-white/10 text-white font-bold text-xs">
          Matches: <span className="text-[#FFB800]">{matches} / {ICONS.length}</span>
        </div>
        <div className="bg-black/65 backdrop-blur px-4 py-1.5 rounded-full border border-white/10 text-white font-bold text-xs">
          Moves: <span className="text-cyan-400">{moves}</span>
        </div>
      </div>

      {/* 4x4 Interactive Monolith Card Matrix */}
      <div className="absolute inset-0 flex items-center justify-center p-4 pointer-events-none">
        <div className="grid grid-cols-4 gap-3 max-w-sm w-full mt-8 pointer-events-auto">
          {cards.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              disabled={matchState !== 'playing' || c.isMatched || c.isFlipped || locked}
              onClick={() => flipCard(idx)}
              className={`h-20 rounded-2xl font-black text-3xl flex items-center justify-center transition-all duration-300 shadow-lg ${
                c.isMatched
                  ? 'bg-emerald-500/20 border-2 border-emerald-400 text-white scale-95 opacity-80'
                  : c.isFlipped
                    ? 'bg-white text-[#191B1F] scale-105 shadow-[#FFB800]/30'
                    : 'bg-indigo-900/80 border border-indigo-400/35 text-indigo-300 hover:scale-105 hover:bg-indigo-800 active:scale-95'
              }`}
            >
              {c.isFlipped || c.isMatched ? c.icon : '❓'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function MemoryMatch3D(props: Props) {
  const existingShell = useContext(GameShellContext);
  if (existingShell) return <MemoryMatchInner {...props} />;
  return (
    <GameShell gameName="Memory Match" onComplete={props.onDone}>
      <MemoryMatchInner {...props} />
    </GameShell>
  );
}
