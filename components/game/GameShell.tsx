'use client';

import React, {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import confetti from 'canvas-confetti';
import { createFullscreenManager, type FullscreenManager } from '@/lib/engine/fullscreen';
import { createLoop } from '@/lib/engine/loop';
import { sound } from '@/lib/sound';
import Loading from './Loading';
import FullscreenPrompt from './FullscreenPrompt';
import HUD from './HUD';
import PauseMenu from './PauseMenu';

// ─── Types ───────────────────────────────────────────────────────────────────

export type GameShellPhase =
  | 'loading'
  | 'prompt'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'results';

export type QualityLevel = 'low' | 'medium' | 'high';

export interface GameInputEvent {
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'keydown' | 'keyup';
  key?: string;
  x?: number;
  y?: number;
}

export interface GameRuntimeContext {
  container: HTMLElement;
  setScore: (score: number) => void;
  endGame: (finalScore: number, won?: boolean) => void;
  quality: QualityLevel;
}

export interface GameDefinition {
  init: (ctx: GameRuntimeContext) => void | Promise<void>;
  update: (dt: number) => void;
  render: (alpha: number) => void;
  onInput?: (event: GameInputEvent) => void;
  dispose: () => void;
}

export interface GameShellContextValue {
  phase: GameShellPhase;
  score: number;
  quality: QualityLevel;
  setScore: (n: number) => void;
  endGame: (finalScore: number, won?: boolean) => void;
  setLoadingDone: () => void;
}

// ─── Context ─────────────────────────────────────────────────────────────────

export const GameShellContext = createContext<GameShellContextValue | null>(null);

export function useGameShell(): GameShellContextValue {
  const ctx = useContext(GameShellContext);
  if (!ctx) throw new Error('useGameShell must be used inside <GameShell>');
  return ctx;
}

// ─── Error Boundary ──────────────────────────────────────────────────────────

interface ErrorBoundaryProps {
  onReset: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class GameErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected 3D rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-3xl bg-[#191B1F] p-8 text-center text-white">
          <div className="mb-3 text-5xl">⚠️</div>
          <h2 className="mb-2 text-2xl font-black">Game failed to render</h2>
          <p className="mb-6 max-w-md text-sm text-white/60">{this.state.message}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              this.props.onReset();
            }}
            className="rounded-xl bg-[#FFB800] px-6 py-3 font-bold text-black transition hover:brightness-110"
          >
            Reload Game
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function readQualityPref(): QualityLevel {
  try {
    const q = localStorage.getItem('lolloop.quality');
    if (q === 'low' || q === 'medium' || q === 'high') return q;
  } catch {
    /* ignore */
  }
  return 'medium';
}

function saveQualityPref(q: QualityLevel) {
  try {
    localStorage.setItem('lolloop.quality', q);
  } catch {
    /* ignore */
  }
}

// ─── Component ───────────────────────────────────────────────────────────────

interface GameShellProps {
  children?: React.ReactNode;
  definition?: GameDefinition;
  gameName?: string;
  highScore?: number;
  onScore?: (score: number) => void;
  onComplete?: (score: number) => void;
}

export default function GameShell({
  children,
  definition,
  gameName,
  highScore,
  onScore,
  onComplete,
}: GameShellProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const fsMgrRef = useRef<FullscreenManager | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [phase, setPhase] = useState<GameShellPhase>('loading');
  const [score, setScoreState] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [wonMatch, setWonMatch] = useState<boolean | null>(null);
  const [countdownN, setCountdownN] = useState(3);
  const [muted, setMuted] = useState(() => sound.getState().isMuted);
  const [quality, setQualityState] = useState<QualityLevel>(readQualityPref);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [runId, setRunId] = useState(0);

  // Sync mute state with global SoundEngine
  useEffect(() => {
    setMuted(sound.getState().isMuted);
    return sound.subscribe(() => {
      setMuted(sound.getState().isMuted);
    });
  }, []);

  // Initialize FullscreenManager once and subscribe to exits
  useEffect(() => {
    const mgr = createFullscreenManager();
    fsMgrRef.current = mgr;
    const unsub = mgr.onChange((isFS) => {
      if (!isFS) {
        setPhase((p) => (p === 'playing' ? 'paused' : p));
      }
    });
    return () => {
      unsub();
      mgr.dispose();
      fsMgrRef.current = null;
    };
  }, []);

  const clearCountdownTimer = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const startCountdown = useCallback(() => {
    clearCountdownTimer();
    setPhase('countdown');
    setCountdownN(3);
    let n = 3;
    countdownTimerRef.current = setInterval(() => {
      n -= 1;
      if (n <= 0) {
        clearCountdownTimer();
        setPhase('playing');
      } else {
        setCountdownN(n);
      }
    }, 1000);
  }, [clearCountdownTimer]);

  useEffect(() => () => clearCountdownTimer(), [clearCountdownTimer]);

  const setLoadingDone = useCallback(() => {
    setLoadingProgress(100);
    const pref = fsMgrRef.current?.getPreference() ?? 'ask';
    if (pref === 'always') {
      if (containerRef.current) {
        void fsMgrRef.current?.request(containerRef.current);
      }
      startCountdown();
    } else if (pref === 'never') {
      startCountdown();
    } else {
      setPhase('prompt');
    }
  }, [startCountdown]);

  // Loading auto-progress (advances automatically once assets/DOM mount)
  useEffect(() => {
    if (phase !== 'loading') return;
    let p = 0;
    const id = setInterval(() => {
      p = Math.min(p + 20, 90);
      setLoadingProgress(p);
      if (p >= 90) clearInterval(id);
    }, 100);
    const t = setTimeout(() => {
      setLoadingDone();
    }, 900);
    return () => {
      clearInterval(id);
      clearTimeout(t);
    };
  }, [phase, setLoadingDone]);

  const handleGoFullscreen = useCallback(() => {
    if (containerRef.current) {
      void fsMgrRef.current?.request(containerRef.current);
    }
    startCountdown();
  }, [startCountdown]);

  const handlePlayHere = useCallback(() => {
    startCountdown();
  }, [startCountdown]);

  const togglePause = useCallback(() => {
    setPhase((p) => (p === 'playing' ? 'paused' : p === 'paused' ? 'playing' : p));
  }, []);

  const handleFullscreenToggle = useCallback(() => {
    if (containerRef.current) {
      void fsMgrRef.current?.toggle(containerRef.current);
    }
  }, []);

  // Keyboard shortcuts: Escape (pause/resume or exit pseudo-fullscreen), F (toggle fullscreen)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (isTyping) return;

      if (e.key === 'Escape') {
        if (fsMgrRef.current?.isPseudoFullscreen) {
          void fsMgrRef.current.exit();
          return;
        }
        if (phase === 'playing' || phase === 'paused') {
          togglePause();
        }
      } else if ((e.key === 'f' || e.key === 'F') && phase !== 'prompt') {
        handleFullscreenToggle();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [phase, togglePause, handleFullscreenToggle]);

  const setScore = useCallback(
    (n: number) => {
      setScoreState(n);
      onScore?.(n);
    },
    [onScore],
  );

  const endGame = useCallback(
    (s: number, won?: boolean) => {
      setFinalScore(s);
      setScoreState(s);
      setWonMatch(won ?? null);
      setPhase('gameover');
    },
    [],
  );

  const handleShowResults = useCallback(() => {
    setPhase('results');
    if (finalScore > 0) {
      try {
        void confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
      } catch {
        /* ignore in headless environments */
      }
    }
    onComplete?.(finalScore);
  }, [finalScore, onComplete]);

  const handleMute = useCallback(() => {
    const next = sound.toggleMute();
    setMuted(next);
  }, []);

  const handleQualityChange = useCallback((q: QualityLevel) => {
    setQualityState(q);
    saveQualityPref(q);
  }, []);

  const handleRestart = useCallback(() => {
    setScoreState(0);
    setFinalScore(0);
    setWonMatch(null);
    setRunId((n) => n + 1);
    startCountdown();
  }, [startCountdown]);

  const handleQuit = useCallback(() => {
    void fsMgrRef.current?.exit();
    if (phase === 'gameover') {
      handleShowResults();
      return;
    }
    if (typeof window !== 'undefined') window.history.back();
  }, [phase, handleShowResults]);

  // Drive GameDefinition loop if supplied
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!definition || !host) return;

    let cancelled = false;
    let loopCtrl: ReturnType<typeof createLoop> | null = null;

    const startDefinition = async () => {
      await definition.init({
        container: host,
        setScore,
        endGame,
        quality,
      });
      if (cancelled) {
        definition.dispose();
        return;
      }
      loopCtrl = createLoop({
        update: (dt) => {
          if (phaseRef.current === 'playing') {
            definition.update(dt);
          }
        },
        render: (alpha) => {
          definition.render(alpha);
        },
      });
      loopCtrl.start();
    };

    void startDefinition();

    const onPointerDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'playing') return;
      const rect = host.getBoundingClientRect();
      definition.onInput?.({
        type: 'pointerdown',
        x: ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
        y: -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1,
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      definition.onInput?.({ type: 'keydown', key: e.code });
    };

    host.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      host.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      loopCtrl?.stop();
      definition.dispose();
    };
  }, [definition, runId, quality, setScore, endGame]);

  const ctxValue: GameShellContextValue = {
    phase,
    score,
    quality,
    setScore,
    endGame,
    setLoadingDone,
  };

  return (
    <GameShellContext.Provider value={ctxValue}>
      <div
        ref={containerRef}
        className="relative h-full w-full overflow-hidden rounded-3xl bg-[#191B1F]"
        style={{ minHeight: 'min(72vh, 620px)' }}
      >
        <GameErrorBoundary onReset={handleRestart}>
          <div
            className={`h-full w-full transition-opacity duration-300 ${
              phase === 'loading' || phase === 'prompt' ? 'opacity-0' : 'opacity-100'
            }`}
          >
            {definition ? <div ref={canvasHostRef} className="h-full w-full min-h-[480px]" /> : children}
          </div>
        </GameErrorBoundary>

        {phase === 'loading' && (
          <Loading
            progress={loadingProgress}
            message={gameName ? `Loading ${gameName}…` : undefined}
          />
        )}

        {phase === 'prompt' && (
          <FullscreenPrompt onFullscreen={handleGoFullscreen} onPlayHere={handlePlayHere} />
        )}

        {phase === 'countdown' && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/30">
            <div
              key={countdownN}
              className="text-8xl sm:text-9xl font-black text-[#FFB800] drop-shadow-[0_0_30px_rgba(255,184,0,0.8)] animate-ping"
              style={{ animationDuration: '0.9s', animationIterationCount: 1 }}
            >
              {countdownN}
            </div>
          </div>
        )}

        {(phase === 'playing' || phase === 'paused') && (
          <HUD
            score={score}
            highScore={highScore}
            onPause={togglePause}
            onFullscreen={handleFullscreenToggle}
            onMute={handleMute}
            muted={muted}
          />
        )}

        {phase === 'paused' && (
          <PauseMenu
            onResume={togglePause}
            onRestart={handleRestart}
            onQuit={handleQuit}
            quality={quality}
            onQualityChange={handleQualityChange}
          />
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm p-6">
            <div className="text-center max-w-sm w-full">
              <div className="mb-2 text-6xl">{wonMatch === true ? '🏆' : '🎮'}</div>
              <h2 className="mb-1 text-4xl font-black text-white">
                {wonMatch === true ? 'Victory!' : 'Game Over'}
              </h2>
              <p className="mb-6 text-2xl font-bold text-[#FFB800]">
                {finalScore.toLocaleString()} pts
              </p>
              <div className="flex flex-col sm:flex-row justify-center gap-3">
                <button
                  type="button"
                  onClick={handleShowResults}
                  className="rounded-xl bg-[#FFB800] px-6 py-3 font-bold text-black transition-transform hover:brightness-110 active:scale-95"
                >
                  Save & Results
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="rounded-xl border border-white/20 px-6 py-3 font-semibold text-white transition-colors hover:bg-white/5"
                >
                  Play Again
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === 'results' && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#191B1F]/95 backdrop-blur-sm p-6">
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
              <div className="mb-2 text-5xl">✨</div>
              <p className="text-xs font-black uppercase tracking-widest text-white/50">
                Match Summary
              </p>
              <h2 className="mt-1 text-4xl font-black text-[#FFB800]">
                {finalScore.toLocaleString()} pts
              </h2>
              {highScore !== undefined && (
                <p className="mt-2 text-xs text-white/60">
                  Best: {Math.max(highScore, finalScore).toLocaleString()} pts
                </p>
              )}
              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="w-full rounded-xl bg-[#FFB800] py-3 font-bold text-black transition hover:brightness-110"
                >
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void fsMgrRef.current?.exit();
                    if (typeof window !== 'undefined') window.history.back();
                  }}
                  className="w-full rounded-xl border border-white/20 py-3 font-semibold text-white hover:bg-white/5"
                >
                  Back to Games
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </GameShellContext.Provider>
  );
}
