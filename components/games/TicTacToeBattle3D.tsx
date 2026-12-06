'use client';

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import GameShell, { GameShellContext } from '@/components/game/GameShell';
import { createGameScene, type SceneContext } from '@/lib/engine/scene';
import { createFSM } from '@/lib/engine/fsm';
import { screenShake, hitStop } from '@/lib/engine/vfx';
import { loadCharacter, type LoadedCharacter } from '@/lib/characters';
import { sound } from '@/lib/sound';
import { getTicTacToeMove, type BotDifficulty } from '@/lib/bots';

interface Props {
  onDone: (score: number) => void;
  botDifficulty?: BotDifficulty;
}

type MatchState = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameover' | 'results';
type MatchEvent = 'READY' | 'START' | 'PAUSE' | 'RESUME' | 'FINISH' | 'SHOW_RESULTS' | 'RESET';

const DIFFICULTY_WIN_SCORE: Record<BotDifficulty, number> = {
  Easy: 60,
  Medium: 75,
  Hard: 90,
  Expert: 100,
};

function checkBoardWinner(b: (string | null)[]): 'X' | 'O' | 'Draw' | null {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const [x, y, z] of lines) {
    if (b[x] && b[x] === b[y] && b[x] === b[z]) {
      return b[x] as 'X' | 'O';
    }
  }
  if (b.every((c) => c !== null)) return 'Draw';
  return null;
}

function TicTacToeInner({ onDone, botDifficulty = 'Medium' }: Props) {
  const shell = useContext(GameShellContext);
  const hostRef = useRef<HTMLDivElement>(null);

  const [board, setBoard] = useState<(string | null)[]>(() => Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [winner, setWinner] = useState<'X' | 'O' | 'Draw' | null>(null);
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

  const runtimeRef = useRef<{
    ctx: SceneContext | null;
    board: (string | null)[];
    turn: 'X' | 'O';
    winner: 'X' | 'O' | 'Draw' | null;
    tokenMeshes: THREE.Object3D[];
    tileMeshes: THREE.Mesh[];
    ember: LoadedCharacter | null;
    glacio: LoadedCharacter | null;
    disposed: boolean;
    endTimeout: ReturnType<typeof setTimeout> | null;
  }>({
    ctx: null,
    board: Array(9).fill(null),
    turn: 'X',
    winner: null,
    tokenMeshes: [],
    tileMeshes: [],
    ember: null,
    glacio: null,
    disposed: false,
    endTimeout: null,
  });

  const resetMatch = useCallback(() => {
    const rt = runtimeRef.current;
    if (rt.endTimeout) {
      clearTimeout(rt.endTimeout);
      rt.endTimeout = null;
    }
    if (rt.ctx) {
      for (const m of rt.tokenMeshes) {
        rt.ctx.scene.remove(m);
      }
    }
    rt.tokenMeshes = [];
    rt.board = Array(9).fill(null);
    rt.turn = 'X';
    rt.winner = null;
    setBoard(Array(9).fill(null));
    setTurn('X');
    setWinner(null);
  }, []);

  // Sync GameShell FSM -> local FSM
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

  const placeMove = useCallback(
    (index: number, symbol: 'X' | 'O') => {
      const rt = runtimeRef.current;
      const ctx = rt.ctx;
      if (!ctx || rt.board[index] || rt.winner || fsmRef.current.state !== 'playing') return;

      sound.playTap();
      rt.board[index] = symbol;
      setBoard([...rt.board]);

      const row = Math.floor(index / 3) - 1;
      const col = (index % 3) - 1;
      const posX = col * 1.9;
      const posZ = row * 1.9;

      // Spawn smooth PBR 3D token
      const tokenGroup = new THREE.Group();
      if (symbol === 'X') {
        const barGeo = new THREE.CapsuleGeometry(0.14, 1.05, 6, 12);
        const mat = new THREE.MeshStandardMaterial({
          color: 0xff5722,
          emissive: 0xff3d00,
          emissiveIntensity: 0.45,
          metalness: 0.35,
          roughness: 0.25,
        });
        const b1 = new THREE.Mesh(barGeo, mat);
        b1.rotation.x = Math.PI / 2;
        b1.rotation.z = Math.PI / 4;
        b1.castShadow = true;
        const b2 = new THREE.Mesh(barGeo, mat);
        b2.rotation.x = Math.PI / 2;
        b2.rotation.z = -Math.PI / 4;
        b2.castShadow = true;
        tokenGroup.add(b1, b2);
        rt.ember?.controller.play('jump');
        ctx.vfx.emit({
          position: new THREE.Vector3(posX, 0.4, posZ),
          count: 14,
          color: [0xff5722, 0xffb800],
          speed: 3.5,
          lifetime: 0.5,
        });
      } else {
        const torusGeo = new THREE.TorusGeometry(0.52, 0.14, 14, 28);
        const mat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x00e5ff,
          emissiveIntensity: 0.45,
          metalness: 0.35,
          roughness: 0.2,
        });
        const ring = new THREE.Mesh(torusGeo, mat);
        ring.rotation.x = Math.PI / 2;
        ring.castShadow = true;
        tokenGroup.add(ring);
        rt.glacio?.controller.play('jump');
        ctx.vfx.emit({
          position: new THREE.Vector3(posX, 0.4, posZ),
          count: 14,
          color: [0x38bdf8, 0x00e5ff],
          speed: 3.5,
          lifetime: 0.5,
        });
      }

      tokenGroup.position.set(posX, 0.32, posZ);
      tokenGroup.scale.setScalar(0.01);
      tokenGroup.userData.popProgress = 0;
      ctx.scene.add(tokenGroup);
      rt.tokenMeshes.push(tokenGroup);

      const res = checkBoardWinner(rt.board);
      if (res) {
        rt.winner = res;
        setWinner(res);
        fsmRef.current.send('FINISH');
        setMatchState(fsmRef.current.state);

        let finalScore = 10;
        if (res === 'X') {
          finalScore = DIFFICULTY_WIN_SCORE[botDifficulty];
          sound.playWin();
          rt.ember?.controller.play('win');
          rt.glacio?.controller.play('lose');
          ctx.vfx.emit({
            position: new THREE.Vector3(0, 1, 0),
            count: 45,
            color: [0xffb800, 0xff5722, 0xffffff],
            speed: 6,
            lifetime: 1.1,
          });
        } else if (res === 'O') {
          finalScore = 10;
          sound.playLose();
          rt.ember?.controller.play('hit');
          rt.glacio?.controller.play('win');
          screenShake(ctx.camera, 0.22, 260);
        } else {
          finalScore = 40;
          sound.playScore();
          rt.ember?.controller.play('idle');
          rt.glacio?.controller.play('idle');
        }

        void hitStop(40);
        shell?.setScore(finalScore);
        rt.endTimeout = setTimeout(() => {
          if (!rt.disposed) {
            shell?.endGame(finalScore, res === 'X');
            onDone(finalScore);
          }
        }, 900);
        return;
      }

      const nextTurn = symbol === 'X' ? 'O' : 'X';
      rt.turn = nextTurn;
      setTurn(nextTurn);
    },
    [botDifficulty, onDone, shell]
  );

  // Build 3D scene
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const rt = runtimeRef.current;
    rt.disposed = false;
    let unsubSceneReady = false;

    const setup = async () => {
      const ctx = await createGameScene({
        container,
        preset: 'neon',
        cameraPos: [0, 7.2, 6.2],
        cameraTarget: [0, 0, 0],
        onUpdate(dt) {
          rt.ember?.update(dt);
          rt.glacio?.update(dt);
          for (const t of rt.tokenMeshes) {
            const p = (t.userData.popProgress as number) ?? 1;
            if (p < 1) {
              const next = Math.min(1, p + dt * 5.5);
              t.userData.popProgress = next;
              const s = 1 - Math.pow(1 - next, 3);
              t.scale.setScalar(s);
            }
          }
        },
      });

      if (rt.disposed) {
        ctx.dispose();
        return;
      }
      rt.ctx = ctx;

      // Arena Board Platform (beveled slate pedestal)
      const boardBase = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, 0.35, 6.4),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 })
      );
      boardBase.position.y = -0.22;
      boardBase.receiveShadow = true;
      ctx.scene.add(boardBase);

      // Interactive 3x3 raised pads
      const tileGeo = new THREE.BoxGeometry(1.65, 0.12, 1.65);
      rt.tileMeshes = [];
      for (let i = 0; i < 9; i++) {
        const row = Math.floor(i / 3) - 1;
        const col = (i % 3) - 1;
        const tile = new THREE.Mesh(
          tileGeo,
          new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            roughness: 0.35,
            metalness: 0.4,
          })
        );
        tile.position.set(col * 1.9, 0, row * 1.9);
        tile.receiveShadow = true;
        tile.userData.cellIndex = i;
        ctx.scene.add(tile);
        rt.tileMeshes.push(tile);
      }

      // Glowing neon grid bars
      const railMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x2563eb,
        emissiveIntensity: 0.7,
        metalness: 0.6,
        roughness: 0.2,
      });
      for (const offset of [-0.95, 0.95]) {
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.1, 0.1), railMat);
        hBar.position.set(0, 0.04, offset);
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 5.8), railMat);
        vBar.position.set(offset, 0.04, 0);
        ctx.scene.add(hBar, vBar);
      }

      // Load signature heroes Ember (X) & Glacio (O)
      const [ember, glacio] = await Promise.all([
        loadCharacter('ember', 0.95),
        loadCharacter('glacio', 0.95),
      ]);
      if (rt.disposed) {
        ember.dispose();
        glacio.dispose();
        return;
      }
      ember.group.position.set(-4.3, 0, 0);
      ember.group.rotation.y = Math.PI / 3;
      glacio.group.position.set(4.3, 0, 0);
      glacio.group.rotation.y = -Math.PI / 3;
      ctx.scene.add(ember.group, glacio.group);
      rt.ember = ember;
      rt.glacio = glacio;

      if (!unsubSceneReady) {
        unsubSceneReady = true;
        shell?.setLoadingDone();
      }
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

  // Bot turn timer — pauses cleanly whenever state !== 'playing'
  useEffect(() => {
    if (turn === 'O' && !winner && matchState === 'playing') {
      const timer = setTimeout(() => {
        const botMove = getTicTacToeMove(runtimeRef.current.board, 'O', 'X', botDifficulty);
        if (botMove !== -1) {
          placeMove(botMove, 'O');
        }
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [turn, winner, matchState, botDifficulty, placeMove]);

  const handleCellClick = (index: number) => {
    if (board[index] || winner || turn !== 'X' || matchState !== 'playing') return;
    placeMove(index, 'X');
  };

  return (
    <div className="relative w-full h-[540px] rounded-3xl overflow-hidden bg-[#05051a] select-none">
      <div ref={hostRef} className="w-full h-full" />

      {/* Turn indicator pill */}
      <div className="absolute top-16 inset-x-4 flex justify-center pointer-events-none">
        <div className="bg-black/60 backdrop-blur px-4 py-1.5 rounded-full border border-white/10 text-white font-bold text-sm">
          {winner
            ? winner === 'X'
              ? 'Ember Wins!'
              : winner === 'O'
                ? 'Glacio Wins!'
                : 'Draw Match!'
            : turn === 'X'
              ? '🔥 Ember Turn (X)'
              : `❄️ Glacio (${botDifficulty}) thinking…`}
        </div>
      </div>

      {/* Accessible 3x3 Hit Grid synced with 3D pads */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="grid grid-cols-3 gap-3 w-72 h-72 mt-4 pointer-events-auto">
          {board.map((cell, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Cell ${idx + 1}${cell ? `: ${cell}` : ''}`}
              disabled={Boolean(cell || winner || turn !== 'X' || matchState !== 'playing')}
              onClick={() => handleCellClick(idx)}
              className={`rounded-2xl font-black text-3xl flex items-center justify-center transition border ${
                cell === 'X'
                  ? 'border-orange-500/50 bg-orange-500/10 text-orange-400'
                  : cell === 'O'
                    ? 'border-cyan-400/50 bg-cyan-400/10 text-cyan-300'
                    : 'border-white/10 bg-white/5 hover:bg-white/15 active:scale-95 text-transparent'
              }`}
            >
              {cell ?? '·'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function TicTacToeBattle3D(props: Props) {
  const existingShell = useContext(GameShellContext);
  if (existingShell) return <TicTacToeInner {...props} />;
  return (
    <GameShell gameName="Tic Tac Toe Battle" onComplete={props.onDone}>
      <TicTacToeInner {...props} />
    </GameShell>
  );
}
