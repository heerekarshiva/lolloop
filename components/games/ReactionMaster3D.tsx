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
type SignalStage = 'waiting' | 'green' | 'early' | 'hit' | 'complete';

const TOTAL_ROUNDS = 3;

function ReactionMasterInner({ onDone }: Props) {
  const shell = useContext(GameShellContext);
  const hostRef = useRef<HTMLDivElement>(null);

  const [round, setRound] = useState(1);
  const [stage, setStage] = useState<SignalStage>('waiting');
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [bestMs, setBestMs] = useState<number | null>(null);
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
    domeMesh: THREE.Mesh | null;
    glacio: LoadedCharacter | null;
    rng: ReturnType<typeof createRNG>;
    round: number;
    stage: SignalStage;
    waitTimer: number;
    greenTimeMs: number;
    bestMs: number | null;
    falseStarts: number;
    disposed: boolean;
    endTimeout: ReturnType<typeof setTimeout> | null;
    nextRoundTimeout: ReturnType<typeof setTimeout> | null;
  }>({
    ctx: null,
    domeMesh: null,
    glacio: null,
    rng: createRNG(),
    round: 1,
    stage: 'waiting',
    waitTimer: 2.0,
    greenTimeMs: 0,
    bestMs: null,
    falseStarts: 0,
    disposed: false,
    endTimeout: null,
    nextRoundTimeout: null,
  });

  const setBeaconColor = useCallback((colorHex: number, emissiveHex: number) => {
    const mesh = rtRef.current.domeMesh;
    if (!mesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    mat.color.setHex(colorHex);
    mat.emissive.setHex(emissiveHex);
  }, []);

  const scheduleRound = useCallback(
    (roundNum: number) => {
      const rt = rtRef.current;
      rt.round = roundNum;
      rt.stage = 'waiting';
      rt.waitTimer = rt.rng.randomFloat(1.6, 3.6);
      setRound(roundNum);
      setStage('waiting');
      setBeaconColor(0xef4444, 0xb91c1c);
      rt.glacio?.controller.play('idle');
    },
    [setBeaconColor]
  );

  const resetMatch = useCallback(() => {
    const rt = rtRef.current;
    if (rt.endTimeout) {
      clearTimeout(rt.endTimeout);
      rt.endTimeout = null;
    }
    if (rt.nextRoundTimeout) {
      clearTimeout(rt.nextRoundTimeout);
      rt.nextRoundTimeout = null;
    }
    rt.rng = createRNG();
    rt.bestMs = null;
    rt.falseStarts = 0;
    setLastMs(null);
    setBestMs(null);
    scheduleRound(1);
  }, [scheduleRound]);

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
      else if (fsm.state === 'paused') {
        fsm.send('RESUME');
        // Re-arm waiting timer if paused during green/waiting so player gets fair delay
        if (rtRef.current.stage === 'waiting' || rtRef.current.stage === 'green') {
          scheduleRound(rtRef.current.round);
        }
      }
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
  }, [shell?.phase, shell, resetMatch, scheduleRound]);

  const handleTap = useCallback(() => {
    const rt = rtRef.current;
    if (fsmRef.current.state !== 'playing') return;

    if (rt.stage === 'waiting') {
      // False start!
      rt.stage = 'early';
      rt.falseStarts += 1;
      setStage('early');
      sound.playHit();
      setBeaconColor(0xf97316, 0xc2410c);
      rt.glacio?.controller.play('hit');
      if (rt.ctx) screenShake(rt.ctx.camera, 0.25, 220);

      rt.nextRoundTimeout = setTimeout(() => {
        if (!rt.disposed && fsmRef.current.state === 'playing') {
          scheduleRound(rt.round);
        }
      }, 900);
      return;
    }

    if (rt.stage === 'green') {
      const ms = Math.max(40, Math.round(performance.now() - rt.greenTimeMs));
      const updatedBest = rt.bestMs === null ? ms : Math.min(rt.bestMs, ms);
      rt.bestMs = updatedBest;
      rt.stage = 'hit';

      setLastMs(ms);
      setBestMs(updatedBest);
      setStage('hit');
      sound.playScore();
      rt.glacio?.controller.play('jump');

      if (rt.ctx) {
        rt.ctx.vfx.emit({
          position: new THREE.Vector3(0, 1.3, 0),
          count: 28,
          color: [0x22c55e, 0xffb800],
          speed: 5,
          lifetime: 0.7,
        });
      }
      void hitStop(30);

      const runningScore = Math.max(
        100,
        Math.min(1000, 1000 - updatedBest - rt.falseStarts * 50)
      );
      shell?.setScore(runningScore);

      if (rt.round >= TOTAL_ROUNDS) {
        rt.stage = 'complete';
        setStage('complete');
        sound.playWin();
        rt.glacio?.controller.play('win');
        fsmRef.current.send('FINISH');
        setMatchState(fsmRef.current.state);

        rt.endTimeout = setTimeout(() => {
          if (!rt.disposed) {
            shell?.endGame(runningScore, true);
            onDone(runningScore);
          }
        }, 900);
      } else {
        const nextR = rt.round + 1;
        rt.nextRoundTimeout = setTimeout(() => {
          if (!rt.disposed && fsmRef.current.state === 'playing') {
            scheduleRound(nextR);
          }
        }, 900);
      }
    }
  }, [onDone, scheduleRound, setBeaconColor, shell]);

  // Spacebar support while playing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && matchState === 'playing') {
        e.preventDefault();
        handleTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [matchState, handleTap]);

  // 3D Scene setup
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const rt = rtRef.current;
    rt.disposed = false;

    const setup = async () => {
      const ctx = await createGameScene({
        container,
        preset: 'sunset',
        cameraPos: [0, 2.2, 5.8],
        cameraTarget: [0, 1.1, 0],
        onUpdate(dt) {
          rt.glacio?.update(dt);

          if (fsmRef.current.state === 'playing' && rt.stage === 'waiting') {
            rt.waitTimer -= dt;
            if (rt.waitTimer <= 0) {
              rt.stage = 'green';
              rt.greenTimeMs = performance.now();
              setStage('green');
              sound.playTap();
              setBeaconColor(0x22c55e, 0x16a34a);
            }
          }
        },
      });

      if (rt.disposed) {
        ctx.dispose();
        return;
      }
      rt.ctx = ctx;

      // Ground disc
      const floor = new THREE.Mesh(
        new THREE.CylinderGeometry(5, 5.5, 0.3, 36),
        new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.6, metalness: 0.2 })
      );
      floor.position.y = -0.15;
      floor.receiveShadow = true;
      ctx.scene.add(floor);

      // Reflex beacon pole + dome
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.28, 1.8, 18),
        new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.6, roughness: 0.3 })
      );
      pole.position.y = 0.6;
      pole.castShadow = true;
      ctx.scene.add(pole);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 28, 28),
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xb91c1c,
          emissiveIntensity: 0.65,
          roughness: 0.15,
          metalness: 0.2,
        })
      );
      dome.position.y = 1.65;
      dome.castShadow = true;
      ctx.scene.add(dome);
      rt.domeMesh = dome;

      // Glacio character spectator/host
      const glacio = await loadCharacter('glacio', 0.9);
      if (rt.disposed) {
        glacio.dispose();
        return;
      }
      glacio.group.position.set(2.4, 0, 0.4);
      glacio.group.rotation.y = -Math.PI / 4;
      ctx.scene.add(glacio.group);
      rt.glacio = glacio;

      shell?.setLoadingDone();
    };

    void setup();

    return () => {
      rt.disposed = true;
      if (rt.endTimeout) clearTimeout(rt.endTimeout);
      if (rt.nextRoundTimeout) clearTimeout(rt.nextRoundTimeout);
      rt.glacio?.dispose();
      rt.ctx?.dispose();
      rt.ctx = null;
    };
  }, [setBeaconColor, shell]);

  return (
    <div className="relative w-full h-[540px] rounded-3xl overflow-hidden bg-[#1e1210] select-none">
      {/* Clickable 3D Arena Canvas (kept strictly separate from HUD buttons) */}
      <div
        ref={hostRef}
        onPointerDown={handleTap}
        className="w-full h-full cursor-pointer"
      />

      {/* Round + Best Reflex HUD */}
      <div className="absolute top-16 inset-x-4 flex justify-center gap-3 pointer-events-none">
        <div className="bg-black/60 backdrop-blur px-4 py-1.5 rounded-full border border-white/10 text-white font-bold text-xs">
          Round <span className="text-[#FFB800]">{round}</span> / {TOTAL_ROUNDS}
        </div>
        <div className="bg-black/60 backdrop-blur px-4 py-1.5 rounded-full border border-white/10 text-white font-bold text-xs">
          Last: <span className="text-white">{lastMs ? `${lastMs} ms` : '---'}</span>
        </div>
        <div className="bg-black/60 backdrop-blur px-4 py-1.5 rounded-full border border-white/10 text-white font-bold text-xs">
          Best: <span className="text-emerald-400">{bestMs ? `${bestMs} ms` : '---'}</span>
        </div>
      </div>

      {/* Stage Prompt Banner */}
      <div className="absolute bottom-24 inset-x-0 flex justify-center pointer-events-none">
        {stage === 'waiting' && (
          <div className="px-7 py-3 rounded-full bg-red-950/85 border border-red-500/50 text-red-300 font-black text-lg animate-pulse">
            WAIT FOR GREEN… 🔴
          </div>
        )}
        {stage === 'green' && (
          <div className="px-8 py-3 rounded-full bg-emerald-950/90 border border-emerald-400 text-emerald-300 font-black text-2xl animate-bounce">
            TAP NOW! 🟢⚡
          </div>
        )}
        {stage === 'early' && (
          <div className="px-7 py-3 rounded-full bg-orange-950/85 border border-orange-500 text-orange-300 font-black text-base">
            Too early! (-50 penalty) Resetting…
          </div>
        )}
        {(stage === 'hit' || stage === 'complete') && (
          <div className="px-7 py-3 rounded-full bg-emerald-950/85 border border-emerald-500 text-emerald-300 font-black text-lg">
            ⚡ {lastMs} ms! {stage === 'complete' ? 'Finish!' : 'Get ready…'}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReactionMaster3D(props: Props) {
  const existingShell = useContext(GameShellContext);
  if (existingShell) return <ReactionMasterInner {...props} />;
  return (
    <GameShell gameName="Reaction Master" onComplete={props.onDone}>
      <ReactionMasterInner {...props} />
    </GameShell>
  );
}
