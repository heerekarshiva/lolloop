'use client';

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import GameShell, { GameShellContext } from '@/components/game/GameShell';
import { createGameScene, type SceneContext } from '@/lib/engine/scene';
import { createFSM } from '@/lib/engine/fsm';
import { screenShake, hitStop } from '@/lib/engine/vfx';
import { loadCharacter, type LoadedCharacter } from '@/lib/characters';
import { createTriviaDeck, type TriviaQuestion } from '@/lib/questions/generator';
import { sound } from '@/lib/sound';
import { type BotDifficulty, getQuizBotAnswer } from '@/lib/bots';

interface Props {
  onDone: (score: number) => void;
  botDifficulty?: BotDifficulty;
}

type MatchState = 'menu' | 'countdown' | 'playing' | 'paused' | 'gameover' | 'results';
type MatchEvent = 'READY' | 'START' | 'PAUSE' | 'RESUME' | 'FINISH' | 'SHOW_RESULTS' | 'RESET';

const QUESTION_TIME_SEC = 12;

function QuizRoyaleInner({ onDone, botDifficulty = 'Medium' }: Props) {
  const shell = useContext(GameShellContext);
  const hostRef = useRef<HTMLDivElement>(null);

  const deckRef = useRef(createTriviaDeck());
  const [question, setQuestion] = useState<TriviaQuestion>(() => deckRef.current.next());
  const [qNum, setQNum] = useState(1);
  const [playerScore, setPlayerScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [streak, setStreak] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [botChoice, setBotChoice] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_SEC);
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
    glacio: LoadedCharacter | null;
    question: TriviaQuestion;
    playerScore: number;
    lives: number;
    streak: number;
    timeLeft: number;
    answered: boolean;
    botAnswered: boolean;
    botDelayLeft: number;
    pendingBotChoice: number;
    advanceDelay: number | null;
    finished: boolean;
    disposed: boolean;
    endTimeout: ReturnType<typeof setTimeout> | null;
  }>({
    ctx: null,
    ember: null,
    glacio: null,
    question,
    playerScore: 0,
    lives: 3,
    streak: 0,
    timeLeft: QUESTION_TIME_SEC,
    answered: false,
    botAnswered: false,
    botDelayLeft: 3.0,
    pendingBotChoice: 0,
    advanceDelay: null,
    finished: false,
    disposed: false,
    endTimeout: null,
  });

  const loadNextQuestion = useCallback((nextNum: number) => {
    const rt = rtRef.current;
    const nextQ = deckRef.current.next();
    const bot = getQuizBotAnswer(nextQ.correct, 4, botDifficulty);

    rt.question = nextQ;
    rt.answered = false;
    rt.botAnswered = false;
    rt.timeLeft = QUESTION_TIME_SEC;
    rt.pendingBotChoice = bot.choice;
    rt.botDelayLeft = bot.delayMs / 1000;
    rt.advanceDelay = null;

    setQuestion(nextQ);
    setQNum(nextNum);
    setSelectedOption(null);
    setBotChoice(null);
    setTimeLeft(QUESTION_TIME_SEC);
    rt.ember?.controller.play('idle');
    rt.glacio?.controller.play('idle');
  }, [botDifficulty]);

  const finishMatch = useCallback(
    (won: boolean) => {
      const rt = rtRef.current;
      if (rt.finished) return;
      rt.finished = true;
      fsmRef.current.send('FINISH');
      setMatchState(fsmRef.current.state);

      const finalScore = Math.min(50000, rt.playerScore);
      shell?.setScore(finalScore);
      if (won) {
        sound.playWin();
        rt.ember?.controller.play('win');
      } else {
        sound.playLose();
        rt.ember?.controller.play('lose');
      }

      rt.endTimeout = setTimeout(() => {
        if (!rt.disposed) {
          shell?.endGame(finalScore, won);
          onDone(finalScore);
        }
      }, 850);
    },
    [onDone, shell]
  );

  const resetMatch = useCallback(() => {
    const rt = rtRef.current;
    if (rt.endTimeout) {
      clearTimeout(rt.endTimeout);
      rt.endTimeout = null;
    }
    deckRef.current = createTriviaDeck();
    rt.playerScore = 0;
    rt.lives = 3;
    rt.streak = 0;
    rt.finished = false;
    setPlayerScore(0);
    setBotScore(0);
    setLives(3);
    setStreak(0);
    loadNextQuestion(1);
  }, [loadNextQuestion]);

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

  const handleAnswer = useCallback(
    (choiceIdx: number) => {
      const rt = rtRef.current;
      if (rt.answered || rt.finished || fsmRef.current.state !== 'playing') return;

      rt.answered = true;
      setSelectedOption(choiceIdx);

      const isRight = choiceIdx === rt.question.correct;
      if (isRight) {
        sound.playScore();
        rt.streak += 1;
        const gained = Math.max(100, Math.round(rt.timeLeft) * 25 + rt.streak * 20);
        rt.playerScore = Math.min(50000, rt.playerScore + gained);
        setStreak(rt.streak);
        setPlayerScore(rt.playerScore);
        shell?.setScore(rt.playerScore);
        rt.ember?.controller.play('jump');
        rt.ctx?.vfx.emit({
          position: new THREE.Vector3(-2.1, 2.2, 0),
          count: 26,
          color: [0xffb800, 0x22c55e, 0x38bdf8],
          speed: 5,
          lifetime: 0.75,
        });
        rt.advanceDelay = 1.1;
      } else {
        sound.playHit();
        rt.streak = 0;
        rt.lives = Math.max(0, rt.lives - 1);
        setStreak(0);
        setLives(rt.lives);
        rt.ember?.controller.play('hit');
        if (rt.ctx) screenShake(rt.ctx.camera, 0.25, 220);
        void hitStop(35);

        if (rt.lives <= 0) {
          finishMatch(rt.playerScore > 0);
        } else {
          rt.advanceDelay = 1.25;
        }
      }
    },
    [finishMatch, shell]
  );

  // Build 3D Quiz Stage
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const rt = rtRef.current;
    rt.disposed = false;
    const initBot = getQuizBotAnswer(rt.question.correct, 4, botDifficulty);
    rt.pendingBotChoice = initBot.choice;
    rt.botDelayLeft = initBot.delayMs / 1000;

    let lastShownSec = QUESTION_TIME_SEC;
    let currentQNum = 1;

    const setup = async () => {
      const ctx = await createGameScene({
        container,
        preset: 'neon',
        cameraPos: [0, 4.4, 7.2],
        cameraTarget: [0, 1.4, 0],
        onUpdate(dt) {
          rt.ember?.update(dt);
          rt.glacio?.update(dt);

          if (fsmRef.current.state !== 'playing' || rt.finished) return;

          // Pending advance to next random question
          if (rt.advanceDelay !== null) {
            rt.advanceDelay -= dt;
            if (rt.advanceDelay <= 0) {
              currentQNum += 1;
              loadNextQuestion(currentQNum);
            }
            return;
          }

          // Bot timer
          if (!rt.botAnswered && !rt.answered) {
            rt.botDelayLeft -= dt;
            if (rt.botDelayLeft <= 0) {
              rt.botAnswered = true;
              setBotChoice(rt.pendingBotChoice);
              if (rt.pendingBotChoice === rt.question.correct) {
                setBotScore((b) => b + 200);
                rt.glacio?.controller.play('jump');
              }
            }
          }

          // Question countdown timer
          rt.timeLeft -= dt;
          const ceilSec = Math.max(0, Math.ceil(rt.timeLeft));
          if (ceilSec !== lastShownSec) {
            lastShownSec = ceilSec;
            setTimeLeft(ceilSec);
          }

          if (rt.timeLeft <= 0 && !rt.answered) {
            rt.answered = true;
            rt.streak = 0;
            rt.lives = Math.max(0, rt.lives - 1);
            setStreak(0);
            setLives(rt.lives);
            sound.playHit();
            rt.ember?.controller.play('hit');

            if (rt.lives <= 0) {
              finishMatch(rt.playerScore > 0);
            } else {
              rt.advanceDelay = 1.0;
            }
          }
        },
      });

      if (rt.disposed) {
        ctx.dispose();
        return;
      }
      rt.ctx = ctx;

      // Gameshow Stage
      const stage = new THREE.Mesh(
        new THREE.CylinderGeometry(5.8, 6.3, 0.5, 36),
        new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.5, roughness: 0.35 })
      );
      stage.position.y = -0.25;
      stage.receiveShadow = true;
      ctx.scene.add(stage);

      // Two Podiums
      [-2.2, 2.2].forEach((x, idx) => {
        const pod = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 1.2, 1.1),
          new THREE.MeshStandardMaterial({
            color: idx === 0 ? 0xff5722 : 0x0284c7,
            roughness: 0.25,
            metalness: 0.3,
          })
        );
        pod.position.set(x, 0.6, 0.6);
        pod.castShadow = true;
        ctx.scene.add(pod);

        const buzz = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.36, 0.14, 18),
          new THREE.MeshStandardMaterial({
            color: 0xffb800,
            emissive: 0xff9800,
            emissiveIntensity: 0.45,
            metalness: 0.8,
          })
        );
        buzz.position.set(x, 1.27, 0.6);
        ctx.scene.add(buzz);
      });

      const [ember, glacio] = await Promise.all([
        loadCharacter('ember', 0.9),
        loadCharacter('glacio', 0.9),
      ]);
      if (rt.disposed) {
        ember.dispose();
        glacio.dispose();
        return;
      }
      ember.group.position.set(-2.2, 0, -0.5);
      glacio.group.position.set(2.2, 0, -0.5);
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
  }, [botDifficulty, finishMatch, loadNextQuestion, shell]);

  return (
    <div className="relative w-full h-[560px] rounded-3xl overflow-hidden bg-[#05051a] select-none">
      <div ref={hostRef} className="w-full h-full" />

      {/* Top Status Strip */}
      <div className="absolute top-16 inset-x-4 flex flex-wrap justify-center gap-2 pointer-events-none">
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          Q#{qNum} · <span className="text-[#FFB800]">{question.category}</span>
        </div>
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          {'❤️'.repeat(lives)}{'🖤'.repeat(Math.max(0, 3 - lives))}
        </div>
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          Streak: <span className="text-emerald-400">{streak}🔥</span>
        </div>
        <div className="bg-black/65 backdrop-blur px-3 py-1 rounded-full border border-white/10 text-white text-xs font-bold">
          Bot: <span className="text-cyan-300">{botScore}</span> ·{' '}
          <span className={timeLeft <= 3 ? 'text-red-400 animate-pulse' : 'text-white'}>
            {timeLeft}s
          </span>
        </div>
      </div>

      {/* Question Banner */}
      <div className="absolute inset-x-4 top-28 flex justify-center pointer-events-none">
        <div className="bg-slate-900/90 text-white px-5 py-4 rounded-2xl border border-white/15 text-center shadow-2xl max-w-lg w-full">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#FFB800]">
            Endless Random Trivia
          </p>
          <h2 className="text-lg sm:text-xl font-black mt-1 leading-snug">{question.q}</h2>
        </div>
      </div>

      {/* 4 Shuffled Options + Bank Score */}
      <div className="absolute inset-x-4 bottom-6 flex flex-col items-center gap-2.5 pointer-events-auto">
        <div className="grid grid-cols-2 gap-2.5 max-w-lg w-full">
          {question.options.map((opt, idx) => {
            const isSelected = selectedOption === idx;
            const isCorrect = idx === question.correct;
            const isRevealed = selectedOption !== null;
            const botPicked = botChoice === idx;

            return (
              <button
                key={`${question.id}-${idx}`}
                type="button"
                disabled={matchState !== 'playing' || selectedOption !== null}
                onClick={() => handleAnswer(idx)}
                className={`relative py-3.5 px-3 rounded-2xl font-bold text-sm shadow-lg transition-all ${
                  isRevealed
                    ? isCorrect
                      ? 'bg-emerald-500 text-black ring-4 ring-emerald-300'
                      : isSelected
                        ? 'bg-red-500 text-white'
                        : 'bg-white/10 text-white/50'
                    : 'bg-white text-[#191B1F] hover:bg-amber-50 active:scale-95'
                }`}
              >
                {opt}
                {botPicked && (
                  <span className="ml-1.5 inline-block rounded-full bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-black text-cyan-700">
                    🤖
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {playerScore > 0 && matchState === 'playing' && (
          <button
            type="button"
            onClick={() => finishMatch(true)}
            className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 text-xs font-bold transition"
          >
            Cash Out &amp; Save ({playerScore.toLocaleString()} pts)
          </button>
        )}
      </div>
    </div>
  );
}

export default function QuizRoyale3D(props: Props) {
  const existingShell = useContext(GameShellContext);
  if (existingShell) return <QuizRoyaleInner {...props} />;
  return (
    <GameShell gameName="Quiz Royale" onComplete={props.onDone}>
      <QuizRoyaleInner {...props} />
    </GameShell>
  );
}
