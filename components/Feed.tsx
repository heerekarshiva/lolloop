'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { GAMES, type GameInfo } from '@/lib/games';
import { createRNG } from '@/lib/engine/rng';
import GameArt3D from '@/components/GameArt3D';
import GameRunner3D from '@/components/GameRunner3D';
import { sound } from '@/lib/sound';

export default function Feed() {
  const [items, setItems] = useState<GameInfo[]>([]);
  const [active, setActive] = useState(0);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [likes, setLikes] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    const rng = createRNG();
    setItems(rng.shuffle(GAMES));

    try {
      const savedLikes = JSON.parse(localStorage.getItem('lolloop:likes') || '[]') as string[];
      if (Array.isArray(savedLikes)) setLikes(savedLikes);
    } catch {
      /* ignore storage errors */
    }
  }, []);

  // Track active full-screen card with a single properly cleaned-up IntersectionObserver
  useEffect(() => {
    const root = containerRef.current;
    if (!root || items.length === 0) return;

    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idxAttr = entry.target.getAttribute('data-feed-index');
            const idx = idxAttr ? Number(idxAttr) : 0;
            setActive(idx);
            setPlayingIndex(null);
            sound.playMusic(items[idx]?.theme || 'arcade');
          }
        }
      },
      { root, threshold: 0.6 }
    );

    sectionRefs.current.forEach((el) => {
      if (el) obs.observe(el);
    });

    return () => obs.disconnect();
  }, [items]);

  const toggleLike = (slug: string) => {
    const isLiked = likes.includes(slug);
    const updated = isLiked ? likes.filter((s) => s !== slug) : [...likes, slug];
    setLikes(updated);
    try {
      localStorage.setItem('lolloop:likes', JSON.stringify(updated));
    } catch {
      /* ignore */
    }
    sound.playScore();
  };

  const shareGame = async (game: GameInfo) => {
    const url = `${typeof window !== 'undefined' ? window.location.origin : ''}/games/${game.slug}`;
    const text = `Play ${game.name} on LOLLOOP 3D! ${game.description}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: game.name, text, url });
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        sound.playScore();
      }
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      ref={containerRef}
      className="h-[100dvh] w-full snap-y snap-mandatory overflow-y-scroll overscroll-contain bg-ink select-none"
      style={{ scrollBehavior: 'smooth' }}
    >
      {items.map((game, idx) => (
        <section
          key={game.slug}
          ref={(el) => {
            sectionRefs.current[idx] = el;
          }}
          data-feed-index={idx}
          className="relative h-[100dvh] w-full snap-start snap-always overflow-hidden flex flex-col justify-end"
        >
          {/* Full-bleed Game Artwork Backdrop */}
          {Math.abs(idx - active) <= 1 && (
            <div className="absolute inset-0 z-0 opacity-55 scale-105 blur-[1px]">
              <GameArt3D game={game} />
            </div>
          )}

          {/* Gradients */}
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/65 to-transparent z-10 pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-96 bg-gradient-to-t from-black/95 via-black/55 to-transparent z-10 pointer-events-none" />

          {/* Framed Game Poster Image Preview in Feed */}
          {playingIndex !== idx && Math.abs(idx - active) <= 1 && (
            <div className="relative z-15 flex-1 flex items-center justify-center px-6 pt-16 pb-4 pointer-events-none">
              <div
                className="relative w-56 sm:w-64 aspect-[2/3] rounded-3xl overflow-hidden border-2 border-white/20 shadow-[0_24px_60px_rgba(0,0,0,0.65)] transition-transform duration-300"
                style={{ boxShadow: `0 20px 55px -12px ${game.accentColor}66` }}
              >
                <GameArt3D game={game} />
                <div className="absolute bottom-3 inset-x-3 rounded-xl bg-black/65 backdrop-blur-sm px-3 py-1.5 text-center border border-white/10">
                  <span className="text-[11px] font-black uppercase tracking-wider text-marigold">
                    {game.category} · 3D Game
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Active In-Feed 3D Gameplay Overlay */}
          {playingIndex === idx ? (
            <div className="absolute inset-0 z-30 bg-ink/95 flex flex-col justify-center items-center p-4">
              <div className="w-full max-w-xl">
                <GameRunner3D game={game} autoStart />
              </div>
              <button
                onClick={() => setPlayingIndex(null)}
                className="fixed top-6 right-6 z-40 px-5 py-2.5 rounded-full bg-white text-ink font-black text-sm shadow-xl active:scale-95"
              >
                Close Game ✕
              </button>
            </div>
          ) : (
            /* Bottom Card Metadata & Actions */
            <div className="relative z-20 flex items-end justify-between p-6 pb-10 max-w-4xl mx-auto w-full gap-4 text-white">
              <div className="space-y-2 max-w-md">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-marigold text-ink text-xs font-black uppercase tracking-wider">
                    {game.category}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white/20 backdrop-blur text-white text-xs font-bold">
                    {game.playerCount}
                  </span>
                  {game.isMultiplayer && (
                    <span className="px-3 py-1 rounded-full bg-cyan-400 text-ink text-xs font-black">
                      MULTIPLAYER
                    </span>
                  )}
                </div>

                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight drop-shadow-md">
                  {game.name}
                </h1>
                <p className="text-sm font-semibold text-white/80 line-clamp-2">
                  {game.description}
                </p>

                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    onClick={() => setPlayingIndex(idx)}
                    className="px-8 py-3.5 rounded-full bg-marigold text-ink font-extrabold text-base shadow-xl hover:scale-105 active:scale-95 transition"
                  >
                    Play 3D 🎮
                  </button>

                  <Link
                    href={`/games/${game.slug}`}
                    className="px-6 py-3.5 rounded-full bg-white/20 backdrop-blur text-white font-bold text-sm hover:bg-white/30 transition"
                  >
                    Details ℹ️
                  </Link>
                </div>
              </div>

              {/* Action Buttons Column */}
              <div className="flex flex-col items-center gap-3">
                <button
                  onClick={() => toggleLike(game.slug)}
                  aria-label="Like game"
                  className={`w-12 h-12 rounded-full flex items-center justify-center backdrop-blur shadow-lg transition active:scale-90 ${
                    likes.includes(game.slug)
                      ? 'bg-red-500 text-white'
                      : 'bg-white/20 text-white hover:bg-white/30'
                  }`}
                >
                  <span className="text-xl">{likes.includes(game.slug) ? '❤️' : '🤍'}</span>
                </button>

                <button
                  onClick={() => shareGame(game)}
                  aria-label="Share game"
                  className="w-12 h-12 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur flex items-center justify-center text-white shadow-lg active:scale-90 transition"
                >
                  <span className="text-xl">↗</span>
                </button>

                <button
                  onClick={() => sound.toggleMusic(game.theme)}
                  aria-label="Toggle music"
                  className="w-12 h-12 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur flex items-center justify-center text-white shadow-lg active:scale-90 transition"
                >
                  <span className="text-xl">🎵</span>
                </button>
              </div>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
