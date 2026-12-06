'use client';

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import GameShell, { GameShellContext } from '@/components/game/GameShell';
import { createGameScene, type SceneContext } from '@/lib/engine/scene';
import { createFSM } from '@/lib/engine/fsm';
import { createRNG } from '@/lib/engine/rng';
import { screenShake, hitStop } from '@/lib/engine/vfx';
import { loadCharacter, type LoadedCharacter } from '@/lib/characters';
import { createEmojiDeck, type EmojiRiddle } from '@/lib/questions/generator';
import { sound } from '@/lib/sound';

interface Props {
  onDone: (score: number) => void;
}

type MatchState = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameover' | 'results';
type MatchEvent = 'READY' | 'START' | 'PAUSE' | 'RESUME' | 'FINISH' | 'SHOW_RESULTS' | 'RESET';

function EmojiMysteryInner({ onDone }: Props) {
  const shell = useContext(GameShellContext);
  const hostRef = useRef<HTMLDivElement>(null);

  const deckRef = useRef(createEmojiDeck());
  const [riddle, setRiddle] = useState<EmojiRiddle>(() => deckRef.current.next());
  const [riddleNum, setRiddleNum] = useState(1);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [locked, setLocked] = useState(false);
  const [hintMsg, setHintMsg] = useState('Decipher the emoji combination!');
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
    glacio: LoadedCharacter | null;
    orbs: THREE.Mesh[];
    riddle: EmojiRiddle;
    riddleNum: number;
    score: number;
    lives: number;
    finished: boolean;
    disposed: boolean;
    nextTimer: ReturnType<typeof setTimeout> | null;
    endTimer: ReturnType<typeof setTimeout> | null;
  }>({
    ctx: null,
    glacio: null,
    orbs: [],
    riddle,
    riddleNum: 1,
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
    deckRef.current = createEmojiDeck();
    const first = deckRef.current.next();
    rt.riddle = first;
    rt.riddleNum = 1;
    rt.score = 0;
    rt.lives = 3;
    rt.finished = false;
    rt.glacio?.controller.play('idle');
    setRiddle(first);
    setRiddleNum(1);
    setScore(0);
    setLives(3);
    setLocked(false);
    setHintMsg('Decipher the emoji combination!');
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
        rt.glacio?.controller.play('win');
      } else {
        sound.playLose();
        rt.glacio?.controller.play('lose');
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

  const handlePick = (opt: string) => {
    const rt = rtRef.current;
    if (locked || rt.finished || fsmRef.current.state !== 'playing') return;

    if (opt === rt.riddle.answer) {
      setLocked(true);
      sound.playScore();
      rt.score = Math.min(50000, rt.score + 200);
      setScore(rt.score);
      shell?.setScore(rt.score);
      setHintMsg('Spot on! ✨ Next random emoji puzzle…');
      rt.glacio?.controller.play('jump');
      rt.ctx?.vfx.emit({
        position: new THREE.Vector3(0, 1.5, 0),
        count: 26,
        color: [0xa855f7, 0xffb800, 0x38bdf8],
        speed: 5,
        lifetime: 0.8,
      });

      rt.nextTimer = setTimeout(() => {
        if (rt.disposed || rt.finished) return;
        const nextR = deckRef.current.next();
        rt.riddle = nextR;
        rt.riddleNum += 1;
        setRiddle(nextR);
        setRiddleNum(rt.riddleNum);
        setLocked(false);
        setHintMsg('Decipher the emoji combination!');
        rt.glacio?.controller.play('idle');
      }, 750);
    } else {
      sound.playHit();
      rt.lives = Math.max(0, rt.lives - 1);
      setLives(rt.lives);
      rt.glacio?.controller.play('hit');
      if (rt.ctx) screenShake(rt.ctx.camera, 0.22, 200);
      void hitStop(30);

      if (rt.lives <= 0) {
        setHintMsg(`Answer was: ${rt.riddle.answer}`);
        finishMatch(rt.score > 0);
      } else {
        setHintMsg('Nope! Look closer at both emojis!');
      }
    }
  };

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const rt = rtRef.current;
    rt.disposed = false;
    const rng = createRNG(777);

    const setup = async () => {
      const ctx = await createGameScene({
        container,
        preset: 'space',
        cameraPos: [0, 2.8, 6.8],
        cameraTarget: [0, 1.0, 0],
        onUpdate(dt, state) {
          rt.glacio?.update(dt);
          rt.orbs.forEach((orb, idx) => {
            orb.rotation.y += dt * 0.7;
            orb.position.y = 1.2 + Math.sin(state.time * 1.8 + idx * 1.3) * 0.25;
          });
        },
      });

      if (rt.disposed) {
        ctx.dispose();
        return;
      }
      rt.ctx = ctx;

      // Crystal oracle pedestal
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(2.4, 2.9, 0.55, 28),
        new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.3, metalness: 0.5 })
      );
      ped.position.y = -0.28;
      ped.receiveShadow = true;
      ctx.scene.add(ped);

      // Orbiting crystal orbs
      const orbs: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const orb = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.28, 0),
          new THREE.MeshStandardMaterial({
            color: i % 2 === 0 ? 0xa855f7 : 0x38bdf8,
            emissive: i % 2 === 0 ? 0x9333ea : 0x0284c7,
            emissiveIntensity: 0.55,
            roughness: 0.15,
            metalness: 0.6,
          })
        );
        const angle = (i / 6) * Math.PI * 2;
        orb.position.set(Math.cos(angle) * 3.2, rng.randomFloat(0.8, 2.0), Math.sin(angle) * 2.2 - 1);
        ctx.scene.add(orb);
        orbs.push(orb);
      }
      rt.orbs = orbs;

      const glacio = await loadCharacter('glacio', 0.9);
      if (rt.disposed) {
        glacio.dispose();
        return;
      }
      glacio.group.position.set(2.8, 0, 0.3);
      glacio.group.rotation.y = -Math.PI / 5;
      ctx.scene.add(glacio.group);
      rt.glacio = glacio;

      shell?.setLoadingDone();
    };

    void setup();

    return () => {
      rt.disposed = true;
      if (rt.nextTimer) clearTimeout(rt.nextTimer);
      if (rt.endTimer) clearTimeout(rt.endTimer);
      rt.glacio?.dispose();
      rt.ctx?.dispose();
      rt.ctx = null;
    };
  }, [shell]);

  return (
    <div className="relative w-full h-[560px] rounded-3xl overflow-hidden bg-black select-none">
      <div ref={hostRef} className="w-full h-full" />

      <div className="absolute top-16 inset-x-4 flex justify-center gap-3 pointer-events-none">
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          Riddle #{riddleNum} · <span className="text-purple-400">{riddle.category}</span>
        </div>
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          {'❤️'.repeat(lives)}{'🖤'.repeat(Math.max(0, 3 - lives))}
        </div>
      </div>

      {/* Floating Emoji Composition */}
      <div className="absolute inset-x-4 top-28 flex flex-col items-center pointer-events-none">
        <div className="text-7xl mb-2 drop-shadow-[0_12px_28px_rgba(168,85,247,0.5)] animate-bounce">
          {riddle.emojis}
        </div>
        <div className="bg-zinc-900/85 px-5 py-1.5 rounded-full border border-white/10 text-xs font-bold text-white/85">
          {hintMsg}
        </div>
      </div>

      {/* Choices + Cash out */}
      <div className="absolute bottom-6 inset-x-4 flex flex-col items-center gap-2.5 pointer-events-auto">
        <div className="grid grid-cols-2 gap-2.5 max-w-md w-full">
          {riddle.options.map((opt, idx) => (
            <button
              key={`${riddle.id}-${idx}`}
              type="button"
              disabled={matchState !== 'playing' || locked}
              onClick={() => handlePick(opt)}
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

export default function EmojiMystery3D(props: Props) {
  const existingShell = useContext(GameShellContext);
  if (existingShell) return <EmojiMysteryInner {...props} />;
  return (
    <GameShell gameName="Emoji Mystery" onComplete={props.onDone}>
      <EmojiMysteryInner {...props} />
    </GameShell>
  );
}
