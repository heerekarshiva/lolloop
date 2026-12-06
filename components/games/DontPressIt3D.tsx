'use client';

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import GameShell, { GameShellContext } from '@/components/game/GameShell';
import { createGameScene, type SceneContext } from '@/lib/engine/scene';
import { createFSM } from '@/lib/engine/fsm';
import { screenShake, hitStop, easeCameraTo } from '@/lib/engine/vfx';
import { loadCharacter, type LoadedCharacter } from '@/lib/characters';
import { sound } from '@/lib/sound';

interface Props {
  onDone: (score: number) => void;
}

type MatchState = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameover' | 'results';
type MatchEvent = 'READY' | 'START' | 'PAUSE' | 'RESUME' | 'FINISH' | 'SHOW_RESULTS' | 'RESET';

const TAUNTS = [
  "Don't you dare touch me!",
  'I see your cursor hovering. Step back!',
  'Press me and the universe restarts!',
  'Seriously, it is just a red button. Boring!',
  'Look away! Think about puppies!',
  'Almost there... resist the temptation!',
];

const TARGET_SECONDS = 30;

function DontPressItInner({ onDone }: Props) {
  const shell = useContext(GameShellContext);
  const hostRef = useRef<HTMLDivElement>(null);

  const [secondsResisted, setSecondsResisted] = useState(0);
  const [tauntIndex, setTauntIndex] = useState(0);
  const [wasPressed, setWasPressed] = useState(false);
  const [gameWon, setGameWon] = useState(false);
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
    buttonMesh: THREE.Mesh | null;
    ember: LoadedCharacter | null;
    elapsedPlaying: number;
    seconds: number;
    pressed: boolean;
    won: boolean;
    disposed: boolean;
    endTimeout: ReturnType<typeof setTimeout> | null;
  }>({
    ctx: null,
    buttonMesh: null,
    ember: null,
    elapsedPlaying: 0,
    seconds: 0,
    pressed: false,
    won: false,
    disposed: false,
    endTimeout: null,
  });

  const resetMatch = useCallback(() => {
    const rt = rtRef.current;
    if (rt.endTimeout) {
      clearTimeout(rt.endTimeout);
      rt.endTimeout = null;
    }
    rt.elapsedPlaying = 0;
    rt.seconds = 0;
    rt.pressed = false;
    rt.won = false;
    if (rt.buttonMesh) {
      rt.buttonMesh.position.y = 0.85;
    }
    rt.ember?.controller.play('idle');
    setSecondsResisted(0);
    setTauntIndex(0);
    setWasPressed(false);
    setGameWon(false);
  }, []);

  // Sync GameShell phase with FSM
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

  const finishGame = useCallback(
    (won: boolean, scoreVal: number) => {
      const rt = rtRef.current;
      fsmRef.current.send('FINISH');
      setMatchState(fsmRef.current.state);
      shell?.setScore(scoreVal);
      rt.endTimeout = setTimeout(() => {
        if (!rt.disposed) {
          shell?.endGame(scoreVal, won);
          onDone(scoreVal);
        }
      }, 950);
    },
    [onDone, shell]
  );

  const pressButton = useCallback(() => {
    const rt = rtRef.current;
    if (rt.pressed || rt.won || fsmRef.current.state !== 'playing') return;
    rt.pressed = true;
    setWasPressed(true);
    sound.playHit();
    sound.playLose();

    if (rt.buttonMesh) {
      rt.buttonMesh.position.y = 0.68;
    }
    rt.ember?.controller.play('hit');

    if (rt.ctx) {
      rt.ctx.vfx.emit({
        position: new THREE.Vector3(0, 1.0, 0),
        count: 50,
        color: [0xff1744, 0xff5722, 0xffb800],
        speed: 6.5,
        lifetime: 1.0,
      });
      screenShake(rt.ctx.camera, 0.35, 350);
    }
    void hitStop(45);
    finishGame(false, rt.seconds);
  }, [finishGame]);

  // 3D Scene setup
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const rt = rtRef.current;
    rt.disposed = false;
    const camGoal = new THREE.Vector3(0, 3.8, 6.2);
    const camLook = new THREE.Vector3(0, 0.9, 0);

    const setup = async () => {
      const ctx = await createGameScene({
        container,
        preset: 'neon',
        cameraPos: [0, 3.8, 6.2],
        cameraTarget: [0, 0.9, 0],
        onUpdate(dt, state) {
          rt.ember?.update(dt);

          if (fsmRef.current.state === 'playing' && !rt.pressed && !rt.won) {
            rt.elapsedPlaying += dt;
            const nextSec = Math.min(TARGET_SECONDS, Math.floor(rt.elapsedPlaying));
            if (nextSec !== rt.seconds) {
              rt.seconds = nextSec;
              setSecondsResisted(nextSec);
              setTauntIndex(Math.floor(nextSec / 5) % TAUNTS.length);
              shell?.setScore(nextSec);

              if (nextSec >= TARGET_SECONDS) {
                rt.won = true;
                setGameWon(true);
                sound.playWin();
                rt.ember?.controller.play('win');
                ctx.vfx.emit({
                  position: new THREE.Vector3(0, 1.5, 0),
                  count: 60,
                  color: [0xffb800, 0x22c55e, 0x38bdf8],
                  speed: 6,
                  lifetime: 1.2,
                });
                finishGame(true, TARGET_SECONDS);
              }
            }

            if (rt.buttonMesh) {
              const urgency = 1 + rt.seconds * 0.12;
              rt.buttonMesh.position.y = 0.85 + Math.sin(state.time * 5 * urgency) * 0.04;
              rt.buttonMesh.rotation.z = Math.sin(state.time * 3.5) * 0.04;
            }
          } else if (rt.pressed) {
            camGoal.set(0, 3.2, 5.4);
            easeCameraTo(ctx.camera, camGoal, camLook, dt, 4);
          }
        },
      });

      if (rt.disposed) {
        ctx.dispose();
        return;
      }
      rt.ctx = ctx;

      // Arena floor
      const floor = new THREE.Mesh(
        new THREE.CylinderGeometry(5.5, 6, 0.3, 36),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.3 })
      );
      floor.position.y = -0.15;
      floor.receiveShadow = true;
      ctx.scene.add(floor);

      // Beveled pedestal
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(1.55, 1.9, 1.5, 32),
        new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.3, metalness: 0.65 })
      );
      stand.position.y = 0.05;
      stand.castShadow = true;
      stand.receiveShadow = true;
      ctx.scene.add(stand);

      // Trim ring
      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(1.56, 0.07, 12, 36),
        new THREE.MeshStandardMaterial({
          color: 0xffb800,
          emissive: 0xff9800,
          emissiveIntensity: 0.35,
          metalness: 0.85,
          roughness: 0.2,
        })
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.78;
      ctx.scene.add(trim);

      // Glossy red forbidden button
      const btn = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.25, 0.45, 36),
        new THREE.MeshPhysicalMaterial({
          color: 0xd50000,
          emissive: 0xff1744,
          emissiveIntensity: 0.5,
          roughness: 0.12,
          metalness: 0.15,
          clearcoat: 1.0,
        })
      );
      btn.position.y = 0.85;
      btn.castShadow = true;
      ctx.scene.add(btn);
      rt.buttonMesh = btn;

      // Signature hero Ember standing next to pedestal
      const ember = await loadCharacter('ember', 0.95);
      if (rt.disposed) {
        ember.dispose();
        return;
      }
      ember.group.position.set(-2.7, 0, 0.4);
      ember.group.rotation.y = Math.PI / 3;
      ctx.scene.add(ember.group);
      rt.ember = ember;

      // Direct 3D button raycast
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const onPointerDown = (e: PointerEvent) => {
        if (!rt.buttonMesh || fsmRef.current.state !== 'playing') return;
        const rect = ctx.renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, ctx.camera);
        if (raycaster.intersectObject(rt.buttonMesh).length > 0) {
          pressButton();
        }
      };
      ctx.renderer.domElement.addEventListener('pointerdown', onPointerDown);

      shell?.setLoadingDone();
    };

    void setup();

    return () => {
      rt.disposed = true;
      if (rt.endTimeout) clearTimeout(rt.endTimeout);
      rt.ember?.dispose();
      rt.ctx?.dispose();
      rt.ctx = null;
    };
  }, [finishGame, pressButton, shell]);

  return (
    <div className="relative w-full h-[540px] rounded-3xl overflow-hidden bg-[#05051a] select-none">
      <div ref={hostRef} className="w-full h-full" />

      {/* Top Timer Banner */}
      <div className="absolute top-16 inset-x-4 flex justify-center pointer-events-none">
        <div className="bg-black/65 backdrop-blur px-5 py-2 rounded-full border border-white/10 text-white font-extrabold text-sm">
          Resist: <span className="text-[#FFB800]">{secondsResisted}s</span> / {TARGET_SECONDS}s
        </div>
      </div>

      {/* Button Whispers */}
      <div className="absolute top-28 inset-x-6 flex justify-center pointer-events-none">
        <div className="bg-zinc-900/90 text-white px-5 py-2.5 rounded-2xl border border-white/15 text-center shadow-xl max-w-sm w-full">
          <p className="text-[10px] uppercase font-bold text-red-400 tracking-widest">
            The Button Whispers
          </p>
          <p className="text-sm font-black text-white mt-0.5">{TAUNTS[tauntIndex]}</p>
        </div>
      </div>

      {/* Temptation CTA */}
      <div className="absolute bottom-8 inset-x-0 flex justify-center pointer-events-auto">
        <button
          type="button"
          disabled={wasPressed || gameWon || matchState !== 'playing'}
          onClick={pressButton}
          className="px-8 py-3.5 rounded-full bg-red-600/90 hover:bg-red-500 disabled:opacity-50 text-white font-black text-base shadow-lg border border-red-400 active:scale-95 transition"
        >
          I CAN&apos;T RESIST... (PRESS ME) 🔴
        </button>
      </div>
    </div>
  );
}

export default function DontPressIt3D(props: Props) {
  const existingShell = useContext(GameShellContext);
  if (existingShell) return <DontPressItInner {...props} />;
  return (
    <GameShell gameName="Don't Press It" onComplete={props.onDone}>
      <DontPressItInner {...props} />
    </GameShell>
  );
}
