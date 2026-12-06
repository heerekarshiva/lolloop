'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { GameInfo } from '@/lib/games';
import { loadGame } from '@/lib/games/registry';
import { BotDifficulty } from '@/lib/bots';
import { sound } from '@/lib/sound';
import GameShell from '@/components/game/GameShell';

interface GameRunnerProps {
  game: GameInfo;
  autoStart?: boolean;
  highScore?: number;
  onDone?: (score: number) => void;
}

export default function GameRunner3D({ game, autoStart = false, highScore, onDone }: GameRunnerProps) {
  const [isPlaying, setIsPlaying] = useState(autoStart);
  const [selectedDifficulty, setSelectedDifficulty] = useState<BotDifficulty>('Medium');
  const [gameMode, setGameMode] = useState<'solo' | 'friends' | 'matchmaking'>('solo');

  const handleFinish = (score: number) => {
    if (onDone) onDone(score);
  };

  const startGame = () => {
    sound.playMusic(game.theme);
    setIsPlaying(true);
  };

  if (!isPlaying) {
    return (
      <div className="bg-white rounded-3xl p-6 border border-ink/10 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <span className="text-6xl inline-block">{game.emoji}</span>
          <h2 className="text-3xl font-extrabold tracking-tight text-ink">{game.name}</h2>
          <p className="text-sm font-semibold text-ink/70 max-w-md mx-auto">{game.description}</p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <span className="px-3 py-1 rounded-full bg-cream text-ink text-xs font-bold uppercase tracking-wider">
              {game.category}
            </span>
            <span className="px-3 py-1 rounded-full bg-field text-ink text-xs font-bold">
              {game.playerCount}
            </span>
          </div>
        </div>

        {game.isMultiplayer && (
          <div className="space-y-4 pt-2 border-t border-ink/10">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-ink/80 text-center">
              Choose Game Mode
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                onClick={() => setGameMode('solo')}
                className={`p-3.5 rounded-2xl border text-left transition ${
                  gameMode === 'solo'
                    ? 'border-ink bg-cream ring-2 ring-marigold'
                    : 'border-ink/10 hover:bg-field'
                }`}
              >
                <span className="block font-extrabold text-sm text-ink">1. Play Solo vs AI</span>
                <span className="block text-xs font-semibold text-ink/60 mt-0.5">
                  Play alone with smart bots
                </span>
              </button>

              <Link
                href={`/multiplayer?game=${game.slug}`}
                className="p-3.5 rounded-2xl border border-ink/10 text-left hover:bg-field transition"
              >
                <span className="block font-extrabold text-sm text-ink">2. Play With Friends</span>
                <span className="block text-xs font-semibold text-ink/60 mt-0.5">
                  Create room & send invite link
                </span>
              </Link>

              <Link
                href={`/multiplayer?game=${game.slug}&match=true`}
                className="p-3.5 rounded-2xl border border-ink/10 text-left hover:bg-field transition"
              >
                <span className="block font-extrabold text-sm text-ink">3. Online Match</span>
                <span className="block text-xs font-semibold text-ink/60 mt-0.5">
                  Instant public matchmaking
                </span>
              </Link>
            </div>

            {gameMode === 'solo' && (
              <div className="pt-2 text-center">
                <span className="text-xs font-extrabold uppercase tracking-wider text-ink/70 mr-3">
                  AI Difficulty:
                </span>
                <div className="inline-flex rounded-full bg-field p-1 gap-1 border border-ink/10">
                  {(['Easy', 'Medium', 'Hard', 'Expert'] as BotDifficulty[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => setSelectedDifficulty(d)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                        selectedDifficulty === d
                          ? 'bg-ink text-white shadow-sm'
                          : 'text-ink/70 hover:text-ink'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="bg-field rounded-2xl p-4 text-xs font-semibold text-ink/80 flex items-start gap-2.5">
          <span className="text-lg">💡</span>
          <div>
            <strong className="block text-ink text-sm">How to Play:</strong>
            {game.instructions}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
          <button
            onClick={startGame}
            className="px-8 py-3.5 rounded-full bg-marigold text-ink font-extrabold text-lg shadow-lg hover:scale-102 active:scale-98 transition text-center"
          >
            Launch 3D Game 🎮
          </button>
          <button
            onClick={() => sound.toggleMusic(game.theme)}
            className="px-5 py-3.5 rounded-full bg-field text-ink font-bold text-sm hover:bg-cream transition flex items-center justify-center gap-2"
          >
            <span>🎵</span> Add Music
          </button>
        </div>
      </div>
    );
  }

  const ActiveGame = loadGame(game.slug) ?? loadGame('jump-rush');

  return (
    <GameShell gameName={game.name} highScore={highScore} onComplete={handleFinish}>
      <div className="relative w-full h-full rounded-3xl overflow-hidden shadow-xl bg-ink">
        {ActiveGame && (
          <ActiveGame onDone={handleFinish} botDifficulty={selectedDifficulty} />
        )}
      </div>
    </GameShell>
  );
}
