'use client';

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import GameShell, { GameShellContext } from '@/components/game/GameShell';
import { createGameScene, type SceneContext } from '@/lib/engine/scene';
import { createFSM } from '@/lib/engine/fsm';
import { screenShake, hitStop } from '@/lib/engine/vfx';
import { loadCharacter, type LoadedCharacter } from '@/lib/characters';
import { createTrickDeck, type TrickQuestion } from '@/lib/questions/generator';
import { sound } from '@/lib/sound';

interface Props {
  onDone: (score: number) => void;
}

type MatchState = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameover' | 'results';
type MatchEvent = 'READY' | 'START' | 'PAUSE' | 'RESUME' | 'FINISH' | 'SHOW_RESULTS' | 'RESET';

function WrongAnswerWinsInner({ onDone }: Props) {
  const shell = useContext(GameShellContext);
  const hostRef = useRef<HTMLDivElement>(null);

  const deckRef = useRef(createTrickDeck());
  const [currQ, setCurrQ] = useState<TrickQuestion>(() => deckRef.current.next());
  const [qNum, setQNum] = useState(1);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [feedback, setFeedback] = useState('Pick the funniest trick answer — skip the boring trap!');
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
    currQ: TrickQuestion;
    qNum: number;
    score: number;
    lives: number;
    finished: boolean;
    disposed: boolean;
    nextTimer: ReturnType<typeof setTimeout> | null;
    endTimer: ReturnType<typeof setTimeout> | null;
  }>({
    ctx: null,
    ember: null,
    currQ,
    qNum: 1,
    score: 0,
    lives: 3,
    finished: false,
    disposed: false,
    nextTimer: null,
    endTimer: null,
  });

  const resetMatch = useCallback(() => {
    const rt = rtRef.current;
    if (rt.nextTimer) clearTimeout(rt.nextTimer);
    if (rt.endTimer) clearTimeout(rt.endTimer);
    deckRef.current = createTrickDeck();
    const first = deckRef.current.next();
    rt.currQ = first;
    rt.qNum = 1;
    rt.score = 0;
    rt.lives = 3;
    rt.finished = false;
    rt.ember?.controller.play('idle');
    setCurrQ(first);
    setQNum(1);
    setScore(0);
    setLives(3);
    setLocked(false);
    setFeedback('Pick the funniest trick answer — skip the boring trap!');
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

  const finishMatch = useCallback(
    (won: boolean) => {
      const rt = rtRef.current;
      if (rt.finished) return;
      rt.finished = true;
      fsmRef.current.send('FINISH');
      setMatchState(fsmRef.current.state);

      const finalScore = Math.min(50000, rt.score);
      shell?.setScore(finalScore);
      if (won) {
        sound.playWin();
        rt.ember?.controller.play('win');
      } else {
        sound.playLose();
        rt.ember?.controller.play('lose');
      }
      rt.endTimer = setTimeout(() => {
        if (!rt.disposed) {
          shell?.endGame(finalScore, won);
          onDone(finalScore);
        }
      }, 850);
    },
    [onDone, shell]
  );

  const handlePick = (idx: number) => {
    const rt = rtRef.current;
    if (locked || rt.finished || fsmRef.current.state !== 'playing') return;

    if (idx === rt.currQ.winIdx) {
      setLocked(true);
      sound.playScore();
      rt.score = Math.min(50000, rt.score + 250);
      setScore(rt.score);
      shell?.setScore(rt.score);
      setFeedback('Comedy gold! 😂 Onto the next random riddle…');
      rt.ember?.controller.play('jump');
      rt.ctx?.vfx.emit({
        position: new THREE.Vector3(0, 1.8, 0),
        count: 28,
        color: [0xffb800, 0xec4899, 0x38bdf8],
        speed: 5.5,
        lifetime: 0.8,
      });

      rt.nextTimer = setTimeout(() => {
        if (rt.disposed || rt.finished) return;
        const nextQ = deckRef.current.next();
        rt.currQ = nextQ;
        rt.qNum += 1;
        setCurrQ(nextQ);
        setQNum(rt.qNum);
        setLocked(false);
        setFeedback('Pick the funniest trick answer!');
        rt.ember?.controller.play('idle');
      }, 950);
    } else {
      sound.playHit();
      rt.lives = Math.max(0, rt.lives - 1);
      setLives(rt.lives);
      rt.ember?.controller.play('hit');
      if (rt.ctx) screenShake(rt.ctx.camera, 0.25, 220);
      void hitStop(35);

      if (rt.lives <= 0) {
        setFeedback('Too serious! Crowd booed! 🎭');
        finishMatch(rt.score > 0);
      } else {
        setFeedback('Too boring & serious! Try another answer! 🤪');
      }
    }
  };

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const rt = rtRef.current;
    rt.disposed = false;

    const setup = async () => {
      const ctx = await createGameScene({
        container,
        preset: 'arena',
        cameraPos: [0, 3.3, 6.2],
        cameraTarget: [0, 1.3, 0],
        onUpdate(dt) {
          rt.ember?.update(dt);
        },
      });

      if (rt.disposed) {
        ctx.dispose();
        return;
      }
      rt.ctx = ctx;

      const stage = new THREE.Mesh(
        new THREE.CylinderGeometry(4.8, 5.2, 0.5, 36),
        new THREE.MeshStandardMaterial({ color: 0x4a044e, roughness: 0.4, metalness: 0.3 })
      );
      stage.position.y = -0.25;
      stage.receiveShadow = true;
      ctx.scene.add(stage);

      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 2.2, 10),
        new THREE.MeshStandardMaterial({ color: 0xffb800, metalness: 0.85, roughness: 0.2 })
      );
      stand.position.set(1.2, 1.1, 0);
      ctx.scene.add(stand);

      const mic = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.6, roughness: 0.3 })
      );
      mic.position.set(1.2, 2.25, 0);
      ctx.scene.add(mic);

      const ember = await loadCharacter('ember', 0.95);
      if (rt.disposed) {
        ember.dispose();
        return;
      }
      ember.group.position.set(-1.3, 0, 0);
      ember.group.rotation.y = Math.PI / 6;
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
    <div className="relative w-full h-[560px] rounded-3xl overflow-hidden bg-[#1e0a2b] select-none">
      <div ref={hostRef} className="w-full h-full" />

      <div className="absolute top-16 inset-x-4 flex justify-center gap-3 pointer-events-none">
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          Question #{qNum}
        </div>
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          {'❤️'.repeat(lives)}{'🖤'.repeat(Math.max(0, 3 - lives))}
        </div>
      </div>

      <div className="absolute top-28 inset-x-4 flex justify-center pointer-events-none">
        <div className="bg-slate-900/90 text-white p-4 rounded-2xl border border-white/15 text-center shadow-2xl max-w-lg w-full">
          <span className="text-[11px] font-bold uppercase tracking-widest text-fuchsia-400">
            Unlimited Comedy Trick Quiz
          </span>
          <h2 className="text-lg sm:text-xl font-black mt-1 leading-snug">{currQ.q}</h2>
          <p className="text-xs font-bold mt-1.5 text-cyan-300">{feedback}</p>
        </div>
      </div>

      <div className="absolute inset-x-4 bottom-6 flex flex-col items-center gap-2.5 pointer-events-auto">
        <div className="grid grid-cols-2 gap-2.5 max-w-lg w-full">
          {currQ.options.map((opt, idx) => (
            <button
              key={`${currQ.id}-${idx}`}
              type="button"
              disabled={matchState !== 'playing' || locked}
              onClick={() => handlePick(idx)}
              className="py-3.5 px-3 rounded-2xl bg-white text-[#191B1F] hover:bg-amber-50 disabled:opacity-60 font-bold text-sm shadow-lg active:scale-95 transition"
            >
              {opt}
            </button>
          ))}
        </div>
        {score > 0 && matchState === 'playing' && (
          <button
            type="button"
            onClick={() => finishMatch(true)}
            className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 text-xs font-bold transition"
          >
            Cash Out &amp; Save ({score.toLocaleString()} pts)
          </button>
        )}
      </div>
    </div>
  );
}

export default function WrongAnswerWins3D(props: Props) {
  const existingShell = useContext(GameShellContext);
  if (existingShell) return <WrongAnswerWinsInner {...props} />;
  return (
    <GameShell gameName="Wrong Answer Wins" onComplete={props.onDone}>
      <WrongAnswerWinsInner {...props} />
    </GameShell>
  );
}
