'use client';

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import GameShell, { GameShellContext } from '@/components/game/GameShell';
import { createGameScene, type SceneContext } from '@/lib/engine/scene';
import { createFSM } from '@/lib/engine/fsm';
import { createRNG } from '@/lib/engine/rng';
import { hitStop } from '@/lib/engine/vfx';
import { loadCharacter, type LoadedCharacter } from '@/lib/characters';
import { generateWordBoard, type WordBoard } from '@/lib/questions/generator';
import { sound } from '@/lib/sound';

interface Props {
  onDone: (score: number) => void;
}

type MatchState = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameover' | 'results';
type MatchEvent = 'READY' | 'START' | 'PAUSE' | 'RESUME' | 'FINISH' | 'SHOW_RESULTS' | 'RESET';

const WORDS_PER_BOARD = 4;

function WordHunterInner({ onDone }: Props) {
  const shell = useContext(GameShellContext);
  const hostRef = useRef<HTMLDivElement>(null);

  const [board, setBoard] = useState<WordBoard>(() => generateWordBoard());
  const [boardNum, setBoardNum] = useState(1);
  const [currentWord, setCurrentWord] = useState('');
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [score, setScore] = useState(0);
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
    gems: THREE.Mesh[];
    board: WordBoard;
    currentWord: string;
    foundWords: string[];
    score: number;
    boardNum: number;
    finished: boolean;
    disposed: boolean;
    nextTimer: ReturnType<typeof setTimeout> | null;
    endTimer: ReturnType<typeof setTimeout> | null;
  }>({
    ctx: null,
    ember: null,
    gems: [],
    board,
    currentWord: '',
    foundWords: [],
    score: 0,
    boardNum: 1,
    finished: false,
    disposed: false,
    nextTimer: null,
    endTimer: null,
  });

  const resetMatch = useCallback(() => {
    const rt = rtRef.current;
    if (rt.nextTimer) clearTimeout(rt.nextTimer);
    if (rt.endTimer) clearTimeout(rt.endTimer);
    const fresh = generateWordBoard();
    rt.board = fresh;
    rt.boardNum = 1;
    rt.currentWord = '';
    rt.foundWords = [];
    rt.score = 0;
    rt.finished = false;
    rt.ember?.controller.play('idle');
    setBoard(fresh);
    setBoardNum(1);
    setCurrentWord('');
    setFoundWords([]);
    setScore(0);
  }, []);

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

  const finishMatch = useCallback(() => {
    const rt = rtRef.current;
    if (rt.finished) return;
    rt.finished = true;
    fsmRef.current.send('FINISH');
    setMatchState(fsmRef.current.state);

    const finalScore = Math.min(50000, rt.score);
    shell?.setScore(finalScore);
    sound.playWin();
    rt.ember?.controller.play('win');
    rt.endTimer = setTimeout(() => {
      if (!rt.disposed) {
        shell?.endGame(finalScore, finalScore > 0);
        onDone(finalScore);
      }
    }, 850);
  }, [onDone, shell]);

  const addLetter = (letter: string) => {
    const rt = rtRef.current;
    if (rt.finished || fsmRef.current.state !== 'playing') return;

    sound.playTap();
    const next = rt.currentWord + letter;
    rt.currentWord = next;
    setCurrentWord(next);

    if (rt.board.validWords.includes(next) && !rt.foundWords.includes(next)) {
      sound.playScore();
      const updated = [...rt.foundWords, next];
      rt.foundWords = updated;
      rt.currentWord = '';
      rt.score = Math.min(50000, rt.score + next.length * 100);

      setFoundWords(updated);
      setCurrentWord('');
      setScore(rt.score);
      shell?.setScore(rt.score);
      rt.ember?.controller.play('jump');
      rt.ctx?.vfx.emit({
        position: new THREE.Vector3(0, 1.2, 0),
        count: 26,
        color: [0xffb800, 0x38bdf8],
        speed: 5,
        lifetime: 0.75,
      });

      if (updated.length >= WORDS_PER_BOARD) {
        sound.playWin();
        rt.score = Math.min(50000, rt.score + 250);
        setScore(rt.score);
        shell?.setScore(rt.score);
        void hitStop(35);

        // Advance automatically to a fresh unlimited random themed board
        rt.nextTimer = setTimeout(() => {
          if (rt.disposed || rt.finished) return;
          const nextBoard = generateWordBoard();
          rt.board = nextBoard;
          rt.boardNum += 1;
          rt.foundWords = [];
          rt.currentWord = '';
          setBoard(nextBoard);
          setBoardNum(rt.boardNum);
          setFoundWords([]);
          setCurrentWord('');
          rt.ember?.controller.play('idle');
        }, 900);
      }
    }
  };

  const clearWord = () => {
    sound.playHit();
    rtRef.current.currentWord = '';
    setCurrentWord('');
  };

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const rt = rtRef.current;
    rt.disposed = false;
    const rng = createRNG(333);

    const setup = async () => {
      const ctx = await createGameScene({
        container,
        preset: 'day',
        cameraPos: [0, 2.2, 8.2],
        cameraTarget: [0, 0.8, 0],
        onUpdate(dt, state) {
          rt.ember?.update(dt);
          rt.gems.forEach((g, idx) => {
            g.rotation.y += dt * 0.6;
            g.rotation.x += dt * 0.35;
            g.position.y += Math.sin(state.time * 1.5 + idx) * dt * 0.2;
          });
        },
      });

      if (rt.disposed) {
        ctx.dispose();
        return;
      }
      rt.ctx = ctx;

      const gems: THREE.Mesh[] = [];
      for (let i = 0; i < 10; i++) {
        const g = new THREE.Mesh(
          new THREE.IcosahedronGeometry(rng.randomFloat(0.28, 0.5)),
          new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0x3b82f6 : 0xffb800,
            roughness: 0.25,
            metalness: 0.6,
          })
        );
        g.position.set(
          rng.randomFloat(-6, 6),
          rng.randomFloat(0.6, 3.5),
          rng.randomFloat(-6, -2)
        );
        ctx.scene.add(g);
        gems.push(g);
      }
      rt.gems = gems;

      const ember = await loadCharacter('ember', 0.9);
      if (rt.disposed) {
        ember.dispose();
        return;
      }
      ember.group.position.set(-3.4, -0.5, 0.6);
      ember.group.rotation.y = Math.PI / 5;
      ctx.scene.add(ember.group);
      rt.ember = ember;

      shell?.setLoadingDone();
    };

    void setup();

    return () => {
      rt.disposed = true;
      if (rt.nextTimer) clearTimeout(rt.nextTimer);
      if (rt.endTimer) clearTimeout(rt.endTimer);
      rt.ember?.dispose();
      rt.ctx?.dispose();
      rt.ctx = null;
    };
  }, [shell]);

  return (
    <div className="relative w-full h-[560px] rounded-3xl overflow-hidden bg-slate-900 select-none">
      <div ref={hostRef} className="w-full h-full" />

      <div className="absolute top-16 inset-x-4 flex justify-center gap-2.5 pointer-events-none">
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          Board #{boardNum} · <span className="text-[#FFB800]">{board.theme}</span>
        </div>
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          Words: <span className="text-cyan-300">{foundWords.length} / {WORDS_PER_BOARD}</span>
        </div>
      </div>

      {/* Spelling Display */}
      <div className="absolute top-26 inset-x-0 flex justify-center pointer-events-none" style={{ top: '6.25rem' }}>
        <div className="bg-zinc-900/90 text-white px-6 py-2.5 rounded-2xl border border-white/15 text-center shadow-lg min-w-[210px]">
          <p className="text-[10px] uppercase font-bold tracking-wider text-white/50">Spelling</p>
          <p className="text-2xl font-black text-cyan-400 tracking-widest min-h-[32px]">
            {currentWord || '___'}
          </p>
        </div>
      </div>

      {/* 4x4 Random Letter Grid */}
      <div className="absolute inset-x-0 bottom-20 flex justify-center px-4 pointer-events-auto">
        <div className="grid grid-cols-4 gap-2 max-w-xs w-full">
          {board.letters.map((char, idx) => (
            <button
              key={`${board.id}-${idx}`}
              type="button"
              disabled={matchState !== 'playing'}
              onClick={() => addLetter(char)}
              className="h-12 rounded-2xl bg-white/15 backdrop-blur border border-white/25 text-white font-black text-xl hover:bg-white hover:text-[#191B1F] disabled:opacity-50 active:scale-95 transition shadow-lg"
            >
              {char}
            </button>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="absolute bottom-5 inset-x-0 flex justify-center gap-3 pointer-events-auto">
        <button
          type="button"
          disabled={matchState !== 'playing'}
          onClick={clearWord}
          className="px-5 py-2 bg-white/20 text-white text-xs font-bold rounded-full hover:bg-white/30"
        >
          Clear ✕
        </button>
        {score > 0 && matchState === 'playing' && (
          <button
            type="button"
            onClick={finishMatch}
            className="px-5 py-2 bg-[#FFB800] text-black text-xs font-black rounded-full hover:brightness-110"
          >
            Bank Score ({score.toLocaleString()})
          </button>
        )}
      </div>
    </div>
  );
}

export default function WordHunter3D(props: Props) {
  const existingShell = useContext(GameShellContext);
  if (existingShell) return <WordHunterInner {...props} />;
  return (
    <GameShell gameName="Word Hunter" onComplete={props.onDone}>
      <WordHunterInner {...props} />
    </GameShell>
  );
}
