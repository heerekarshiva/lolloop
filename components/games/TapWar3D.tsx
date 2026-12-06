'use client';

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import GameShell, { GameShellContext } from '@/components/game/GameShell';
import { createGameScene, type SceneContext } from '@/lib/engine/scene';
import { createFSM } from '@/lib/engine/fsm';
import { screenShake, hitStop } from '@/lib/engine/vfx';
import { loadCharacter, type LoadedCharacter } from '@/lib/characters';
import { sound } from '@/lib/sound';
import { type BotDifficulty, getTapWarIntervalMs } from '@/lib/bots';

interface Props {
  onDone: (score: number) => void;
  botDifficulty?: BotDifficulty;
}

type MatchState = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameover' | 'results';
type MatchEvent = 'READY' | 'START' | 'PAUSE' | 'RESUME' | 'FINISH' | 'SHOW_RESULTS' | 'RESET';

function TapWarInner({ onDone, botDifficulty = 'Medium' }: Props) {
  const shell = useContext(GameShellContext);
  const hostRef = useRef<HTMLDivElement>(null);

  const [markerPos, setMarkerPos] = useState(0);
  const [playerTaps, setPlayerTaps] = useState(0);
  const [botTaps, setBotTaps] = useState(0);
  const [matchState, setMatchState] = useState<MatchState>('menu');
  const [playerWon, setPlayerWon] = useState<boolean | null>(null);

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
    markerPos: number;
    playerTaps: number;
    botTaps: number;
    ropeMesh: THREE.Mesh | null;
    flagMesh: THREE.Mesh | null;
    ember: LoadedCharacter | null;
    glacio: LoadedCharacter | null;
    finished: boolean;
    disposed: boolean;
    endTimeout: ReturnType<typeof setTimeout> | null;
  }>({
    ctx: null,
    markerPos: 0,
    playerTaps: 0,
    botTaps: 0,
    ropeMesh: null,
    flagMesh: null,
    ember: null,
    glacio: null,
    finished: false,
    disposed: false,
    endTimeout: null,
  });

  const resetMatch = useCallback(() => {
    const rt = rtRef.current;
    if (rt.endTimeout) {
      clearTimeout(rt.endTimeout);
      rt.endTimeout = null;
    }
    rt.markerPos = 0;
    rt.playerTaps = 0;
    rt.botTaps = 0;
    rt.finished = false;
    if (rt.flagMesh) rt.flagMesh.position.x = 0;
    if (rt.ember) {
      rt.ember.group.position.x = -3.0;
      rt.ember.controller.play('idle');
    }
    if (rt.glacio) {
      rt.glacio.group.position.x = 3.0;
      rt.glacio.controller.play('idle');
    }
    setMarkerPos(0);
    setPlayerTaps(0);
    setBotTaps(0);
    setPlayerWon(null);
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
      rtRef.current.ember?.controller.play('run');
      rtRef.current.glacio?.controller.play('run');
      setMatchState(fsm.state);
    } else if (shell.phase === 'paused') {
      fsm.send('PAUSE');
      rtRef.current.ember?.controller.play('idle');
      rtRef.current.glacio?.controller.play('idle');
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
      setPlayerWon(won);
      fsmRef.current.send('FINISH');
      setMatchState(fsmRef.current.state);

      const finalScore = Math.min(200, won ? Math.max(rt.playerTaps, 60) : rt.playerTaps);
      shell?.setScore(finalScore);

      if (won) {
        sound.playWin();
        rt.ember?.controller.play('win');
        rt.glacio?.controller.play('lose');
        rt.ctx?.vfx.emit({
          position: new THREE.Vector3(-2.0, 1.2, 0),
          count: 45,
          color: [0xffb800, 0xff5722, 0xffffff],
          speed: 6,
          lifetime: 1.0,
        });
      } else {
        sound.playLose();
        rt.ember?.controller.play('hit');
        rt.glacio?.controller.play('win');
        if (rt.ctx) screenShake(rt.ctx.camera, 0.25, 280);
      }

      void hitStop(40);
      rt.endTimeout = setTimeout(() => {
        if (!rt.disposed) {
          shell?.endGame(finalScore, won);
          onDone(finalScore);
        }
      }, 900);
    },
    [onDone, shell]
  );

  const tap = useCallback(() => {
    const rt = rtRef.current;
    if (rt.finished || fsmRef.current.state !== 'playing') return;

    sound.playTap();
    rt.playerTaps += 1;
    setPlayerTaps(rt.playerTaps);

    rt.markerPos = Math.max(-100, Math.min(100, rt.markerPos - 4.8));
    setMarkerPos(rt.markerPos);
    shell?.setScore(Math.min(200, rt.playerTaps));

    if (rt.ctx) {
      rt.ctx.vfx.emit({
        position: new THREE.Vector3(-2.6, 0.9, 0),
        count: 8,
        color: [0xffb800, 0xff5722],
        speed: 3,
        lifetime: 0.35,
      });
    }

    if (rt.markerPos <= -100) {
      finishMatch(true);
    }
  }, [finishMatch, shell]);

  // Spacebar support while playing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && matchState === 'playing') {
        e.preventDefault();
        tap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [matchState, tap]);

  // Bot tapping interval — pauses automatically whenever matchState !== 'playing'
  useEffect(() => {
    if (matchState !== 'playing') return;
    const intervalMs = getTapWarIntervalMs(botDifficulty);

    const id = setInterval(() => {
      const rt = rtRef.current;
      if (rt.finished || fsmRef.current.state !== 'playing') return;
      rt.botTaps += 1;
      setBotTaps(rt.botTaps);
      rt.markerPos = Math.max(-100, Math.min(100, rt.markerPos + 3.8));
      setMarkerPos(rt.markerPos);
      if (rt.markerPos >= 100) {
        finishMatch(false);
      }
    }, intervalMs);

    return () => clearInterval(id);
  }, [matchState, botDifficulty, finishMatch]);

  // 3D Scene setup
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const rt = rtRef.current;
    rt.disposed = false;

    const setup = async () => {
      const ctx = await createGameScene({
        container,
        preset: 'arena',
        cameraPos: [0, 3.6, 7.2],
        cameraTarget: [0, 0.9, 0],
        onUpdate(dt) {
          rt.ember?.update(dt);
          rt.glacio?.update(dt);

          const shiftX = (rt.markerPos / 100) * 1.4;
          if (rt.flagMesh) {
            rt.flagMesh.position.x += (shiftX - rt.flagMesh.position.x) * Math.min(1, dt * 14);
          }
          if (rt.ropeMesh) {
            rt.ropeMesh.position.x += (shiftX * 0.5 - rt.ropeMesh.position.x) * Math.min(1, dt * 14);
          }
          if (rt.ember) {
            rt.ember.group.position.x += (-3.0 + shiftX * 0.45 - rt.ember.group.position.x) * Math.min(1, dt * 10);
          }
          if (rt.glacio) {
            rt.glacio.group.position.x += (3.0 + shiftX * 0.45 - rt.glacio.group.position.x) * Math.min(1, dt * 10);
          }
        },
      });

      if (rt.disposed) {
        ctx.dispose();
        return;
      }
      rt.ctx = ctx;

      // Arena floor & mud pit
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(11, 0.4, 4.5),
        new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.65, metalness: 0.25 })
      );
      floor.position.y = -0.2;
      floor.receiveShadow = true;
      ctx.scene.add(floor);

      const pit = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 0.42, 4.55),
        new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.95 })
      );
      pit.position.y = -0.2;
      ctx.scene.add(pit);

      // Rope + gold center ribbon flag
      const rope = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 6.2, 12),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 })
      );
      rope.rotation.z = Math.PI / 2;
      rope.position.set(0, 0.72, 0);
      rope.castShadow = true;
      ctx.scene.add(rope);
      rt.ropeMesh = rope;

      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.55, 0.12),
        new THREE.MeshStandardMaterial({
          color: 0xffb800,
          emissive: 0xff8f00,
          emissiveIntensity: 0.4,
        })
      );
      flag.position.set(0, 0.72, 0);
      flag.castShadow = true;
      ctx.scene.add(flag);
      rt.flagMesh = flag;

      // Ember (left) vs Glacio (right)
      const [ember, glacio] = await Promise.all([
        loadCharacter('ember', 0.95),
        loadCharacter('glacio', 0.95),
      ]);
      if (rt.disposed) {
        ember.dispose();
        glacio.dispose();
        return;
      }
      ember.group.position.set(-3.0, 0, 0);
      ember.group.rotation.y = Math.PI / 2;
      glacio.group.position.set(3.0, 0, 0);
      glacio.group.rotation.y = -Math.PI / 2;
      ctx.scene.add(ember.group, glacio.group);
      rt.ember = ember;
      rt.glacio = glacio;

      shell?.setLoadingDone();
    };

    void setup();

    return () => {
      rt.disposed = true;
      if (rt.endTimeout) clearTimeout(rt.endTimeout);
      rt.ember?.dispose();
      rt.glacio?.dispose();
      rt.ctx?.dispose();
      rt.ctx = null;
    };
  }, [shell]);

  return (
    <div className="relative w-full h-[540px] rounded-3xl overflow-hidden bg-[#1b2430] select-none">
      <div ref={hostRef} className="w-full h-full" />

      {/* Tug counts + Tension bar */}
      <div className="absolute top-16 inset-x-6 flex flex-col gap-2 pointer-events-none">
        <div className="flex justify-between text-xs font-extrabold text-white">
          <span className="bg-black/60 px-3 py-1 rounded-full text-orange-400">
            🔥 Ember: {playerTaps} taps
          </span>
          <span className="bg-black/60 px-3 py-1 rounded-full text-cyan-300">
            ❄️ Glacio ({botDifficulty}): {botTaps} taps
          </span>
        </div>
        <div className="w-full h-4 rounded-full bg-zinc-900 border border-white/15 overflow-hidden flex">
          <div
            className="h-full bg-orange-500 transition-all duration-75"
            style={{ width: `${Math.max(0, 50 - markerPos / 2)}%` }}
          />
          <div
            className="h-full bg-cyan-400 transition-all duration-75"
            style={{ width: `${Math.max(0, 50 + markerPos / 2)}%` }}
          />
        </div>
      </div>

      {/* Tap Trigger */}
      <div className="absolute bottom-8 inset-x-0 flex justify-center pointer-events-auto">
        <button
          type="button"
          disabled={matchState !== 'playing' || playerWon !== null}
          onPointerDown={tap}
          className="w-36 h-36 rounded-full bg-gradient-to-t from-amber-500 to-yellow-400 disabled:opacity-50 text-black font-black text-2xl shadow-[0_12px_40px_rgba(255,184,0,0.45)] border-4 border-white active:scale-90 transition transform"
        >
          TAP! 👆
        </button>
      </div>
    </div>
  );
}

export default function TapWar3D(props: Props) {
  const existingShell = useContext(GameShellContext);
  if (existingShell) return <TapWarInner {...props} />;
  return (
    <GameShell gameName="Tap War" onComplete={props.onDone}>
      <TapWarInner {...props} />
    </GameShell>
  );
}
