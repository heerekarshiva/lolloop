'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

interface FullscreenPromptProps {
  onFullscreen: () => void;
  onPlayHere: () => void;
}

export default function FullscreenPrompt({ onFullscreen, onPlayHere }: FullscreenPromptProps) {
  const fsRef = useRef<HTMLButtonElement>(null);
  const playHereRef = useRef<HTMLButtonElement>(null);
  const checkboxRef = useRef<HTMLInputElement>(null);
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    fsRef.current?.focus();
  }, []);

  const saveChoice = useCallback(
    (choice: 'always' | 'never') => {
      if (!remember) return;
      try {
        localStorage.setItem('lolloop.fullscreen', choice);
      } catch {
        /* ignore storage errors */
      }
    },
    [remember],
  );

  const handleFullscreen = useCallback(() => {
    saveChoice('always');
    onFullscreen();
  }, [onFullscreen, saveChoice]);

  const handlePlayHere = useCallback(() => {
    saveChoice('never');
    onPlayHere();
  }, [onPlayHere, saveChoice]);

  useEffect(() => {
    const focusables = () =>
      [fsRef.current, playHereRef.current, checkboxRef.current].filter(
        (el): el is HTMLButtonElement | HTMLInputElement => el !== null,
      );

    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && document.activeElement !== playHereRef.current) {
        e.preventDefault();
        handleFullscreen();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handlePlayHere();
      } else if (e.key === 'Tab') {
        const list = focusables();
        if (list.length === 0) return;
        const idx = list.indexOf(document.activeElement as HTMLButtonElement | HTMLInputElement);
        e.preventDefault();
        const nextIdx = e.shiftKey
          ? (idx <= 0 ? list.length - 1 : idx - 1)
          : (idx + 1) % list.length;
        list[nextIdx]?.focus();
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleFullscreen, handlePlayHere]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Play in fullscreen?"
    >
      <div className="mx-4 w-full max-w-sm rounded-2xl border border-white/10 bg-[#191B1F] p-8 shadow-2xl">
        <div className="mb-2 text-center text-3xl">🎮</div>
        <h2 className="mb-1 text-center text-xl font-bold text-white">Play in fullscreen?</h2>
        <p className="mb-6 text-center text-sm text-white/60">
          Best 3D experience without distractions
        </p>

        <div className="flex flex-col gap-3">
          <button
            ref={fsRef}
            type="button"
            onClick={handleFullscreen}
            className="w-full rounded-xl bg-[#FFB800] py-3 font-bold text-black transition-transform hover:brightness-110 active:scale-95"
          >
            Fullscreen
          </button>
          <button
            ref={playHereRef}
            type="button"
            onClick={handlePlayHere}
            className="w-full rounded-xl border border-white/20 py-3 font-semibold text-white transition-colors hover:bg-white/5"
          >
            Play here
          </button>
        </div>

        <label className="mt-5 flex cursor-pointer items-center justify-center gap-2 text-sm text-white/60">
          <input
            ref={checkboxRef}
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 accent-[#FFB800]"
          />
          Remember my choice
        </label>
      </div>
    </div>
  );
}
