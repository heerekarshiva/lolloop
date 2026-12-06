'use client';

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import GameShell, { GameShellContext } from '@/components/game/GameShell';
import { createGameScene, type SceneContext } from '@/lib/engine/scene';
import { createFSM } from '@/lib/engine/fsm';
import { screenShake, hitStop } from '@/lib/engine/vfx';
import { loadCharacter, type LoadedCharacter } from '@/lib/characters';
import { generateLogicLockPuzzle, type LogicLockPuzzle } from '@/lib/questions/generator';
import { sound } from '@/lib/sound';

interface Props {
  onDone: (score: number) => void;
}

type MatchState = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameover' | 'results';
type MatchEvent = 'READY' | 'START' | 'PAUSE' | 'RESUME' | 'FINISH' | 'SHOW_RESULTS' | 'RESET';

function LogicLockInner({ onDone }: Props) {
  const shell = useContext(GameShellContext);
  const hostRef = useRef<HTMLDivElement>(null);

  const [puzzle, setPuzzle] = useState<LogicLockPuzzle>(() => generateLogicLockPuzzle());
  const [currentDial, setCurrentDial] = useState(0);
  const [unlockedDials, setUnlockedDials] = useState<number[]>([]);
  const [vaultsCracked, setVaultsCracked] = useState(0);
  const [clueFeedback, setClueFeedback] = useState('');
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
    dialMesh: THREE.Group | null;
    glacio: LoadedCharacter | null;
    puzzle: LogicLockPuzzle;
    dialVal: number;
    dialAngle: number;
    unlocked: number[];
    vaults: number;
    finished: boolean;
    disposed: boolean;
    nextTimer: ReturnType<typeof setTimeout> | null;
    endTimer: ReturnType<typeof setTimeout> | null;
  }>({
    ctx: null,
    dialMesh: null,
    glacio: null,
    puzzle,
    dialVal: 0,
    dialAngle: 0,
    unlocked: [],
    vaults: 0,
    finished: false,
    disposed: false,
    nextTimer: null,
    endTimer: null,
  });

  const resetMatch = useCallback(() => {
    const rt = rtRef.current;
    if (rt.nextTimer) clearTimeout(rt.nextTimer);
    if (rt.endTimer) clearTimeout(rt.endTimer);
    const fresh = generateLogicLockPuzzle();
    rt.puzzle = fresh;
    rt.dialVal = 0;
    rt.dialAngle = 0;
    rt.unlocked = [];
    rt.vaults = 0;
    rt.finished = false;
    if (rt.dialMesh) rt.dialMesh.rotation.z = 0;
    rt.glacio?.controller.play('idle');
    setPuzzle(fresh);
    setCurrentDial(0);
    setUnlockedDials([]);
    setVaultsCracked(0);
    setClueFeedback(fresh.clues[0]);
  }, []);

  useEffect(() => {
    setClueFeedback(puzzle.clues[0]);
  }, [puzzle]);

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

    const finalScore = Math.min(100, rt.vaults);
    shell?.setScore(finalScore);
    sound.playWin();
    rt.glacio?.controller.play('win');
    rt.endTimer = setTimeout(() => {
      if (!rt.disposed) {
        shell?.endGame(finalScore, finalScore > 0);
        onDone(finalScore);
      }
    }, 850);
  }, [onDone, shell]);

  const rotateDial = useCallback((dir: -1 | 1) => {
    const rt = rtRef.current;
    if (rt.finished || fsmRef.current.state !== 'playing') return;
    sound.playTap();
    rt.dialVal = (rt.dialVal + dir + 10) % 10;
    rt.dialAngle += dir * (Math.PI / 5);
    setCurrentDial(rt.dialVal);
    if (rt.dialMesh) {
      rt.dialMesh.rotation.z = -rt.dialAngle;
    }
  }, []);

  const submitDigit = useCallback(() => {
    const rt = rtRef.current;
    if (rt.finished || fsmRef.current.state !== 'playing') return;

    const stageIdx = rt.unlocked.length;
    if (stageIdx >= 3) return;
    const expected = rt.puzzle.combo[stageIdx];

    if (rt.dialVal === expected) {
      sound.playScore();
      const nextUnlocked = [...rt.unlocked, rt.dialVal];
      rt.unlocked = nextUnlocked;
      setUnlockedDials(nextUnlocked);
      rt.glacio?.controller.play('jump');
      rt.ctx?.vfx.emit({
        position: new THREE.Vector3(0, 0.5, 1.5),
        count: 22,
        color: [0xffb800, 0x22c55e],
        speed: 4.5,
        lifetime: 0.7,
      });

      if (nextUnlocked.length === 3) {
        sound.playWin();
        rt.vaults = Math.min(100, rt.vaults + 1);
        setVaultsCracked(rt.vaults);
        shell?.setScore(rt.vaults);
        setClueFeedback('VAULT UNLOCKED! Spawning next randomized safe…');
        void hitStop(40);

        rt.nextTimer = setTimeout(() => {
          if (rt.disposed || rt.finished) return;
          const nextPuzzle = generateLogicLockPuzzle();
          rt.puzzle = nextPuzzle;
          rt.unlocked = [];
          rt.dialVal = 0;
          setPuzzle(nextPuzzle);
          setUnlockedDials([]);
          setCurrentDial(0);
          setClueFeedback(nextPuzzle.clues[0]);
          rt.glacio?.controller.play('idle');
        }, 1100);
      } else {
        setClueFeedback(rt.puzzle.clues[nextUnlocked.length]);
      }
    } else {
      sound.playHit();
      rt.glacio?.controller.play('hit');
      if (rt.ctx) screenShake(rt.ctx.camera, 0.2, 180);
      const hint = rt.dialVal < expected ? 'Too LOW — dial higher!' : 'Too HIGH — dial lower!';
      setClueFeedback(`${hint} (${rt.puzzle.clues[stageIdx]})`);
    }
  }, [shell]);

  // Arrow keys & Enter support while playing
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (matchState !== 'playing') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        rotateDial(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        rotateDial(1);
      } else if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        submitDigit();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [matchState, rotateDial, submitDigit]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const rt = rtRef.current;
    rt.disposed = false;

    const setup = async () => {
      const ctx = await createGameScene({
        container,
        preset: 'castle',
        cameraPos: [0, 1.5, 7.6],
        cameraTarget: [0, 0.2, 0],
        onUpdate(dt) {
          rt.glacio?.update(dt);
        },
      });

      if (rt.disposed) {
        ctx.dispose();
        return;
      }
      rt.ctx = ctx;

      // Vault safe body + door + brass tumbler dial
      const vault = new THREE.Group();
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 5.6, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.8, roughness: 0.3 })
      );
      vault.add(frame);

      const door = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1, 2.1, 0.35, 32),
        new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.9, roughness: 0.2 })
      );
      door.rotation.x = Math.PI / 2;
      door.position.z = 1.18;
      vault.add(door);

      const dial = new THREE.Group();
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.05, 0.45, 24),
        new THREE.MeshStandardMaterial({ color: 0xffb800, metalness: 0.9, roughness: 0.15 })
      );
      knob.rotation.x = Math.PI / 2;
      dial.add(knob);

      const mark = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.35, 8),
        new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 0.5 })
      );
      mark.position.set(0, 1.0, 0.15);
      dial.add(mark);

      dial.position.set(0, 0, 1.45);
      vault.add(dial);
      ctx.scene.add(vault);
      rt.dialMesh = dial;

      const glacio = await loadCharacter('glacio', 0.9);
      if (rt.disposed) {
        glacio.dispose();
        return;
      }
      glacio.group.position.set(-3.6, -2.5, 0.8);
      glacio.group.rotation.y = Math.PI / 5;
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
    <div className="relative w-full h-[560px] rounded-3xl overflow-hidden bg-zinc-950 select-none">
      <div ref={hostRef} className="w-full h-full" />

      {/* Vault HUD */}
      <div className="absolute top-16 inset-x-4 flex justify-center gap-3 pointer-events-none">
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          Vaults Cracked: <span className="text-[#FFB800]">{vaultsCracked}</span>
        </div>
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          Digits:{' '}
          <span className="text-emerald-400">
            {[0, 1, 2].map((i) => (unlockedDials[i] !== undefined ? unlockedDials[i] : '_')).join(' - ')}
          </span>
        </div>
      </div>

      {/* Clue Banner */}
      <div className="absolute top-28 inset-x-4 flex justify-center pointer-events-none">
        <div className="bg-zinc-900/90 text-white px-5 py-2.5 rounded-2xl border border-white/15 text-center shadow-xl max-w-md w-full">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#FFB800]">
            Endless Cryptex Clue
          </p>
          <p className="text-sm font-black mt-0.5">{clueFeedback}</p>
        </div>
      </div>

      {/* Dial Controls */}
      <div className="absolute bottom-6 inset-x-4 flex flex-col items-center gap-2.5 pointer-events-auto">
        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={matchState !== 'playing'}
            onClick={() => rotateDial(-1)}
            className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white font-black text-xl active:scale-90 transition"
          >
            ◀
          </button>
          <div className="w-20 h-14 rounded-2xl bg-[#FFB800] text-black flex items-center justify-center font-black text-3xl shadow-xl">
            {currentDial}
          </div>
          <button
            type="button"
            disabled={matchState !== 'playing'}
            onClick={() => rotateDial(1)}
            className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white font-black text-xl active:scale-90 transition"
          >
            ▶
          </button>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            disabled={matchState !== 'playing'}
            onClick={submitDigit}
            className="px-6 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm active:scale-95 transition"
          >
            Lock Tumbler Digit
          </button>
          {vaultsCracked > 0 && matchState === 'playing' && (
            <button
              type="button"
              onClick={finishMatch}
              className="px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition"
            >
              Bank Vaults ({vaultsCracked})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LogicLock3D(props: Props) {
  const existingShell = useContext(GameShellContext);
  if (existingShell) return <LogicLockInner {...props} />;
  return (
    <GameShell gameName="Logic Lock" onComplete={props.onDone}>
      <LogicLockInner {...props} />
    </GameShell>
  );
}
