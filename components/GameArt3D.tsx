'use client';

import React from 'react';
import { type GameCategory, type GameInfo } from '@/lib/games';

interface GameArtProps {
  game: GameInfo;
  className?: string;
}

const CATEGORY_PALETTES: Record<GameCategory, { top: string; mid: string; bot: string; grid: string }> = {
  arcade:      { top: '#1d1128', mid: '#2d1b42', bot: '#120b18', grid: '#ff5722' },
  puzzle:      { top: '#0f172a', mid: '#1e1b4b', bot: '#090d1a', grid: '#6366f1' },
  multiplayer: { top: '#0b192c', mid: '#172554', bot: '#070f1d', grid: '#00e5ff' },
  adventure:   { top: '#0a221c', mid: '#133a2f', bot: '#071410', grid: '#10b981' },
  funny:       { top: '#2b1224', mid: '#3f1533', bot: '#160912', grid: '#ffb800' },
};

function renderGameScene(game: GameInfo): React.ReactNode {
  switch (game.slug) {
    // ── ARCADE 1–10 ──────────────────────────────────────────────────────────
    case 'jump-rush':
      return (
        <>
          <path d="M35 385 L165 385 L220 485 L0 485 Z" fill="#37474f" />
          <path d="M220 320 L365 320 L400 445 L180 445 Z" fill="#455a64" />
          <circle cx="160" cy="272" r="34" fill="#ff5722" />
          <circle cx="150" cy="264" r="6" fill="#fff" />
          <circle cx="170" cy="264" r="6" fill="#fff" />
          <polygon points="262,320 278,284 294,320" fill="#ff1744" />
        </>
      );
    case 'brick-smash':
      return (
        <>
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3, 4].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={58 + c * 58}
                y={180 + r * 34}
                width="50"
                height="26"
                rx="6"
                fill={['#e91e63', '#ff5722', '#ffb800', '#00bcd4'][r]}
              />
            ))
          )}
          <circle cx="200" cy="365" r="14" fill="#ffffff" />
          <rect x="135" y="455" width="130" height="22" rx="11" fill="#ffb800" />
        </>
      );
    case 'bubble-pop':
      return (
        <>
          <circle cx="120" cy="375" r="46" fill="#00e5ff" opacity="0.78" />
          <circle cx="136" cy="360" r="11" fill="#ffffff" opacity="0.65" />
          <circle cx="280" cy="260" r="62" fill="#80d8ff" opacity="0.82" />
          <circle cx="300" cy="240" r="15" fill="#ffffff" opacity="0.65" />
          <circle cx="190" cy="195" r="36" fill="#e040fb" opacity="0.75" />
          <circle cx="245" cy="435" r="30" fill="#69f0ae" opacity="0.75" />
        </>
      );
    case 'slice-master':
      return (
        <>
          <circle cx="145" cy="325" r="48" fill="#ff1744" />
          <circle cx="265" cy="295" r="40" fill="#ffb800" />
          <path d="M70 420 Q200 280 335 175" stroke="#ffffff" strokeWidth="9" strokeLinecap="round" fill="none" />
          <circle cx="185" cy="220" r="24" fill="#76ff03" />
        </>
      );
    case 'bounce-mania':
      return (
        <>
          <rect x="180" y="150" width="40" height="350" rx="8" fill="#2e1065" />
          <ellipse cx="200" cy="255" rx="125" ry="24" fill="#7c4dff" />
          <ellipse cx="200" cy="355" rx="125" ry="24" fill="#651fff" />
          <ellipse cx="200" cy="450" rx="125" ry="24" fill="#5e35b1" />
          <circle cx="200" cy="215" r="20" fill="#00e5ff" />
        </>
      );
    case 'traffic-escape':
      return (
        <>
          <path d="M90 520 L175 180 L225 180 L310 520 Z" fill="#212529" />
          <line x1="200" y1="520" x2="200" y2="180" stroke="#ffb800" strokeWidth="6" strokeDasharray="28 18" />
          <rect x="155" y="385" width="90" height="52" rx="12" fill="#ffb800" />
          <rect x="225" y="270" width="58" height="38" rx="8" fill="#f44336" />
        </>
      );
    case 'whack-attack':
      return (
        <>
          <ellipse cx="200" cy="410" rx="115" ry="42" fill="#1a120b" />
          <ellipse cx="200" cy="355" rx="64" ry="58" fill="#795548" />
          <circle cx="180" cy="335" r="8" fill="#111" />
          <circle cx="220" cy="335" r="8" fill="#111" />
          <ellipse cx="200" cy="365" rx="20" ry="12" fill="#ffab91" />
          <rect x="235" y="215" width="120" height="42" rx="10" fill="#ffb800" transform="rotate(-28 235 215)" />
        </>
      );
    case 'block-drop':
      return (
        <>
          {[0, 1, 2].map((i) => (
            <rect key={i} x={130 + i * 42} y="380" width="38" height="38" rx="6" fill="#00e5ff" />
          ))}
          <rect x="172" y="338" width="38" height="38" rx="6" fill="#00e5ff" />
          <rect x="214" y="422" width="38" height="38" rx="6" fill="#ff9100" />
          <rect x="256" y="422" width="38" height="38" rx="6" fill="#ff9100" />
          <rect x="130" y="250" width="38" height="38" rx="6" fill="#a855f7" />
          <rect x="130" y="292" width="38" height="38" rx="6" fill="#a855f7" />
        </>
      );
    case 'space-defender':
      return (
        <>
          <polygon points="200,300 155,395 245,395" fill="#00e5ff" />
          <polygon points="200,320 120,380 280,380" fill="#1e293b" />
          <line x1="170" y1="295" x2="170" y2="195" stroke="#00e5ff" strokeWidth="5" />
          <line x1="230" y1="295" x2="230" y2="195" stroke="#00e5ff" strokeWidth="5" />
          <circle cx="200" cy="185" r="30" fill="#ff1744" />
        </>
      );
    case 'sky-hopper':
      return (
        <>
          <ellipse cx="135" cy="405" rx="75" ry="26" fill="#ffffff" opacity="0.9" />
          <ellipse cx="265" cy="305" rx="75" ry="26" fill="#ffffff" opacity="0.9" />
          <ellipse cx="165" cy="215" rx="58" ry="20" fill="#e0f2fe" opacity="0.8" />
          <circle cx="265" cy="240" r="28" fill="#0284c7" />
        </>
      );

    // ── PUZZLE 11–20 ─────────────────────────────────────────────────────────
    case 'number-merge':
      return (
        <>
          <rect x="95" y="210" width="95" height="95" rx="18" fill="#f59e0b" />
          <text x="142" y="270" textAnchor="middle" fontSize="34" fontWeight="900" fill="#111">2048</text>
          <rect x="210" y="210" width="95" height="95" rx="18" fill="#ef4444" />
          <text x="257" y="270" textAnchor="middle" fontSize="34" fontWeight="900" fill="#fff">512</text>
          <rect x="95" y="325" width="95" height="95" rx="18" fill="#3b82f6" />
          <text x="142" y="385" textAnchor="middle" fontSize="34" fontWeight="900" fill="#fff">128</text>
          <rect x="210" y="325" width="95" height="95" rx="18" fill="#10b981" />
          <text x="257" y="385" textAnchor="middle" fontSize="34" fontWeight="900" fill="#fff">1024</text>
        </>
      );
    case 'sudoku-sprint':
      return (
        <>
          <rect x="88" y="205" width="224" height="224" rx="16" fill="#1e293b" stroke="#38bdf8" strokeWidth="4" />
          <line x1="163" y1="205" x2="163" y2="429" stroke="#38bdf8" strokeWidth="3" />
          <line x1="237" y1="205" x2="237" y2="429" stroke="#38bdf8" strokeWidth="3" />
          <line x1="88" y1="280" x2="312" y2="280" stroke="#38bdf8" strokeWidth="3" />
          <line x1="88" y1="354" x2="312" y2="354" stroke="#38bdf8" strokeWidth="3" />
          <text x="125" y="255" textAnchor="middle" fontSize="30" fontWeight="900" fill="#ffb800">9</text>
          <text x="200" y="329" textAnchor="middle" fontSize="30" fontWeight="900" fill="#38bdf8">5</text>
          <text x="275" y="403" textAnchor="middle" fontSize="30" fontWeight="900" fill="#10b981">3</text>
        </>
      );
    case 'memory-match':
      return (
        <>
          {[0, 1].map((r) =>
            [0, 1, 2].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={82 + c * 82}
                y={220 + r * 112}
                width="70"
                height="96"
                rx="14"
                fill={r === 0 && c === 1 ? '#ffffff' : r === 1 && c === 2 ? '#ffb800' : '#4338ca'}
                stroke="#818cf8"
                strokeWidth="3"
              />
            ))
          )}
          <text x="199" y="278" textAnchor="middle" fontSize="34">💎</text>
          <text x="281" y="390" textAnchor="middle" fontSize="34">💎</text>
        </>
      );
    case 'slide-it':
      return (
        <>
          {[1, 2, 3, 4, 5, 6, 7].map((n, idx) => {
            const col = idx % 3;
            const row = Math.floor(idx / 3);
            return (
              <g key={n}>
                <rect x={96 + col * 72} y={208 + row * 72} width="64" height="64" rx="12" fill="#0ea5e9" />
                <text x={128 + col * 72} y={250 + row * 72} textAnchor="middle" fontSize="26" fontWeight="900" fill="#fff">{n}</text>
              </g>
            );
          })}
        </>
      );
    case 'maze-runner':
      return (
        <>
          <rect x="80" y="200" width="240" height="240" rx="16" fill="#064e3b" stroke="#34d399" strokeWidth="6" />
          <path d="M140 200 V340 H260 M200 260 V440 M140 380 H200" stroke="#34d399" strokeWidth="14" strokeLinecap="round" fill="none" />
          <circle cx="110" cy="240" r="14" fill="#ffb800" />
          <circle cx="290" cy="400" r="16" fill="#22c55e" />
        </>
      );
    case 'connect-quest':
      return (
        <>
          <path d="M110 240 H220 V360 H300" stroke="#22d3ee" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M110 380 H170 V290 H290" stroke="#f43f5e" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="110" cy="240" r="22" fill="#22d3ee" />
          <circle cx="300" cy="360" r="22" fill="#22d3ee" />
          <circle cx="110" cy="380" r="22" fill="#f43f5e" />
          <circle cx="290" cy="290" r="22" fill="#f43f5e" />
        </>
      );
    case 'match-mania':
      return (
        <>
          <polygon points="130,220 165,260 130,300 95,260" fill="#ec4899" />
          <polygon points="200,220 235,260 200,300 165,260" fill="#ec4899" />
          <polygon points="270,220 305,260 270,300 235,260" fill="#ec4899" />
          <circle cx="130" cy="360" r="28" fill="#ffb800" />
          <circle cx="200" cy="360" r="28" fill="#38bdf8" />
          <circle cx="270" cy="360" r="28" fill="#22c55e" />
        </>
      );
    case 'spot-the-change':
      return (
        <>
          <rect x="62" y="220" width="126" height="190" rx="16" fill="#1e293b" stroke="#94a3b8" strokeWidth="3" />
          <rect x="212" y="220" width="126" height="190" rx="16" fill="#1e293b" stroke="#ffb800" strokeWidth="3" />
          <circle cx="125" cy="290" r="28" fill="#38bdf8" />
          <circle cx="275" cy="290" r="28" fill="#f43f5e" />
          <circle cx="275" cy="290" r="42" stroke="#ffb800" strokeWidth="4" strokeDasharray="6 6" fill="none" />
        </>
      );
    case 'logic-lock':
      return (
        <>
          <rect x="95" y="195" width="210" height="245" rx="28" fill="#27272a" stroke="#52525b" strokeWidth="6" />
          <circle cx="200" cy="318" r="76" fill="#3f3f46" stroke="#ffb800" strokeWidth="8" />
          <circle cx="200" cy="318" r="34" fill="#ffb800" />
          <polygon points="200,228 188,252 212,252" fill="#ef4444" />
        </>
      );
    case 'word-hunter':
      return (
        <>
          {['G', 'A', 'M', 'E'].map((ch, idx) => (
            <g key={ch}>
              <rect x={68 + idx * 68} y="255" width="58" height="68" rx="14" fill="#4f46e5" stroke="#818cf8" strokeWidth="3" />
              <text x={97 + idx * 68} y="300" textAnchor="middle" fontSize="32" fontWeight="900" fill="#fff">{ch}</text>
            </g>
          ))}
          <rect x="90" y="348" width="220" height="44" rx="22" fill="#0f172a" stroke="#38bdf8" strokeWidth="3" />
        </>
      );

    // ── MULTIPLAYER 21–30 ────────────────────────────────────────────────────
    case 'tic-tac-toe':
      return (
        <>
          <line x1="150" y1="200" x2="150" y2="440" stroke="#3b82f6" strokeWidth="8" />
          <line x1="250" y1="200" x2="250" y2="440" stroke="#3b82f6" strokeWidth="8" />
          <line x1="80" y1="280" x2="320" y2="280" stroke="#3b82f6" strokeWidth="8" />
          <line x1="80" y1="360" x2="320" y2="360" stroke="#3b82f6" strokeWidth="8" />
          <circle cx="200" cy="320" r="30" stroke="#ffb800" strokeWidth="12" fill="none" />
          <path d="M95 215 L135 255 M135 215 L95 255" stroke="#00e5ff" strokeWidth="12" strokeLinecap="round" />
        </>
      );
    case 'duo-dash':
      return (
        <>
          <path d="M70 500 L150 200 L250 200 L330 500 Z" fill="#1e293b" />
          <line x1="200" y1="500" x2="200" y2="200" stroke="#fff" strokeWidth="4" strokeDasharray="20 14" />
          <rect x="118" y="350" width="56" height="90" rx="16" fill="#ff5722" />
          <rect x="226" y="320" width="56" height="90" rx="16" fill="#00e5ff" />
        </>
      );
    case 'quiz-royale':
      return (
        <>
          <polygon points="100,140 165,450 35,450" fill="#a855f7" opacity="0.22" />
          <polygon points="300,140 365,450 235,450" fill="#00e5ff" opacity="0.22" />
          <rect x="75" y="320" width="90" height="120" rx="14" fill="#0284c7" />
          <rect x="235" y="320" width="90" height="120" rx="14" fill="#e11d48" />
          <ellipse cx="120" cy="316" rx="28" ry="10" fill="#ffb800" />
          <ellipse cx="280" cy="316" rx="28" ry="10" fill="#ffb800" />
          <text x="200" y="255" textAnchor="middle" fontSize="64" fontWeight="900" fill="#ffb800">?</text>
        </>
      );
    case 'tap-war':
      return (
        <>
          <line x1="70" y1="330" x2="330" y2="330" stroke="#d97706" strokeWidth="12" strokeLinecap="round" />
          <circle cx="90" cy="300" r="32" fill="#ff5722" />
          <circle cx="310" cy="300" r="32" fill="#38bdf8" />
          <rect x="188" y="305" width="24" height="50" rx="6" fill="#ffb800" />
        </>
      );
    case 'rock-paper-clash':
      return (
        <>
          <circle cx="115" cy="325" r="44" fill="#64748b" />
          <rect x="165" y="220" width="70" height="92" rx="10" fill="#f8fafc" />
          <path d="M265 360 L325 290 M325 360 L265 290" stroke="#f43f5e" strokeWidth="14" strokeLinecap="round" />
        </>
      );
    case 'four-in-a-row':
      return (
        <>
          <rect x="80" y="205" width="240" height="215" rx="18" fill="#1d4ed8" />
          {[0, 1, 2, 3].map((c) =>
            [0, 1, 2].map((r) => (
              <circle
                key={`${r}-${c}`}
                cx={118 + c * 54}
                cy={248 + r * 62}
                r="20"
                fill={(r === c) ? '#ef4444' : (r + c) % 2 === 0 ? '#ffb800' : '#0f172a'}
              />
            ))
          )}
        </>
      );
    case 'pong-rivals':
      return (
        <>
          <rect x="65" y="245" width="22" height="120" rx="11" fill="#00e5ff" />
          <rect x="313" y="285" width="22" height="120" rx="11" fill="#ff1744" />
          <line x1="200" y1="200" x2="200" y2="440" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="4" strokeDasharray="12 12" />
          <circle cx="200" cy="315" r="18" fill="#ffb800" />
        </>
      );
    case 'snake-arena':
      return (
        <>
          <path d="M85 380 Q140 260 200 320 T315 260" stroke="#22c55e" strokeWidth="32" strokeLinecap="round" fill="none" />
          <circle cx="318" cy="258" r="22" fill="#4ade80" />
          <circle cx="150" cy="240" r="16" fill="#ef4444" />
        </>
      );
    case 'draw-guess':
      return (
        <>
          <ellipse cx="200" cy="405" rx="95" ry="24" fill="#334155" />
          <rect x="178" y="310" width="44" height="44" rx="6" fill="#00e5ff" />
          <rect x="178" y="262" width="44" height="44" rx="6" fill="#ffb800" />
          <rect x="132" y="262" width="44" height="44" rx="6" fill="#ff4081" />
          <rect x="224" y="262" width="44" height="44" rx="6" fill="#22c55e" />
        </>
      );
    case 'mini-battle-arena':
      return (
        <>
          <ellipse cx="200" cy="380" rx="140" ry="52" fill="#312e81" stroke="#a855f7" strokeWidth="5" />
          <circle cx="135" cy="325" r="32" fill="#ff5722" />
          <circle cx="265" cy="325" r="32" fill="#38bdf8" />
          <polygon points="200,250 185,290 215,290" fill="#ffb800" />
        </>
      );

    // ── ADVENTURE 31–40 ──────────────────────────────────────────────────────
    case 'you-and-me':
      return (
        <>
          <path d="M0 250 L200 250 L200 500 L0 500 Z" fill="#451a03" />
          <path d="M200 250 L400 250 L400 500 L200 500 Z" fill="#082f49" />
          <circle cx="120" cy="320" r="34" fill="#ff5722" />
          <polygon points="120,260 105,290 135,290" fill="#ff3d00" />
          <circle cx="280" cy="320" r="34" fill="#00e5ff" />
          <polygon points="280,260 265,285 295,285" fill="#38bdf8" />
          <circle cx="200" cy="400" r="45" stroke="#ffd700" strokeWidth="8" fill="none" />
        </>
      );
    case 'escape-together':
      return (
        <>
          <rect x="115" y="210" width="170" height="220" rx="85" fill="#1e293b" stroke="#ffb800" strokeWidth="8" />
          <circle cx="150" cy="370" r="24" fill="#ff5722" />
          <circle cx="250" cy="370" r="24" fill="#38bdf8" />
        </>
      );
    case 'jungle-quest':
      return (
        <>
          <ellipse cx="110" cy="240" rx="65" ry="45" fill="#16a34a" />
          <ellipse cx="290" cy="250" rx="70" ry="50" fill="#15803d" />
          <rect x="96" y="265" width="28" height="170" fill="#78350f" />
          <rect x="276" y="275" width="28" height="160" fill="#78350f" />
          <circle cx="200" cy="355" r="32" fill="#fbbf24" />
        </>
      );
    case 'treasure-hunt':
      return (
        <>
          <rect x="115" y="295" width="170" height="110" rx="18" fill="#78350f" stroke="#ffb800" strokeWidth="6" />
          <path d="M115 315 Q200 225 285 315 Z" fill="#92400e" stroke="#ffb800" strokeWidth="6" />
          <circle cx="200" cy="335" r="20" fill="#ffb800" />
        </>
      );
    case 'castle-escape':
      return (
        <>
          <rect x="105" y="250" width="190" height="185" fill="#475569" />
          <rect x="95" y="220" width="42" height="215" fill="#64748b" />
          <rect x="263" y="220" width="42" height="215" fill="#64748b" />
          <rect x="165" y="335" width="70" height="100" rx="35" fill="#0f172a" />
        </>
      );
    case 'space-buddies':
      return (
        <>
          <circle cx="145" cy="315" r="40" fill="#ff5722" />
          <circle cx="255" cy="315" r="40" fill="#38bdf8" />
          <path d="M145 315 C180 265 220 365 255 315" stroke="#ffb800" strokeWidth="6" fill="none" />
          <circle cx="310" cy="215" r="26" fill="#a855f7" />
        </>
      );
    case 'ocean-explorer':
      return (
        <>
          <ellipse cx="200" cy="325" rx="95" ry="52" fill="#eab308" />
          <circle cx="235" cy="320" r="22" fill="#38bdf8" stroke="#fff" strokeWidth="4" />
          <circle cx="110" cy="250" r="16" fill="#e0f2fe" opacity="0.7" />
          <circle cx="135" cy="220" r="10" fill="#e0f2fe" opacity="0.7" />
        </>
      );
    case 'island-survival':
      return (
        <>
          <ellipse cx="200" cy="400" rx="145" ry="42" fill="#f59e0b" />
          <path d="M210 380 Q235 280 265 230" stroke="#78350f" strokeWidth="18" strokeLinecap="round" fill="none" />
          <ellipse cx="265" cy="225" rx="68" ry="22" fill="#22c55e" />
          <circle cx="155" cy="365" r="22" fill="#ef4444" />
        </>
      );
    case 'robo-rescue':
      return (
        <>
          <rect x="135" y="235" width="130" height="110" rx="22" fill="#64748b" stroke="#38bdf8" strokeWidth="5" />
          <circle cx="170" cy="285" r="16" fill="#00e5ff" />
          <circle cx="230" cy="285" r="16" fill="#00e5ff" />
          <line x1="200" y1="235" x2="200" y2="195" stroke="#ffb800" strokeWidth="6" />
          <circle cx="200" cy="190" r="12" fill="#ffb800" />
        </>
      );
    case 'haunted-escape':
      return (
        <>
          <path d="M135 385 V285 A65 65 0 0 1 265 285 V385 L238 360 L212 385 L188 360 L162 385 Z" fill="#e2e8f0" opacity="0.9" />
          <circle cx="176" cy="285" r="11" fill="#1e1b4b" />
          <circle cx="224" cy="285" r="11" fill="#1e1b4b" />
        </>
      );

    // ── FUNNY & PARTY 41–50 ──────────────────────────────────────────────────
    case 'reaction-master':
      return (
        <>
          <rect x="184" y="340" width="32" height="120" fill="#52525b" />
          <circle cx="200" cy="285" r="82" fill="#22c55e" stroke="#4ade80" strokeWidth="8" />
          <polygon points="210,235 170,290 202,290 190,340 232,278 200,278" fill="#ffb800" />
        </>
      );
    case 'wrong-answer-wins':
      return (
        <>
          <ellipse cx="200" cy="400" rx="120" ry="30" fill="#581c87" />
          <rect x="193" y="290" width="14" height="105" fill="#ffb800" />
          <circle cx="200" cy="272" r="32" fill="#f43f5e" />
          <text x="125" y="245" fontSize="42">🤪</text>
          <text x="255" y="255" fontSize="38">🎭</text>
        </>
      );
    case 'dont-press-it':
      return (
        <>
          <polygon points="110,430 290,430 260,340 140,340" fill="#27272a" stroke="#ffb800" strokeWidth="4" />
          <ellipse cx="200" cy="318" rx="68" ry="32" fill="#dc2626" />
          <ellipse cx="200" cy="306" rx="54" ry="22" fill="#ef4444" />
        </>
      );
    case 'crazy-wheel':
      return (
        <>
          <circle cx="200" cy="315" r="112" fill="#ffb800" stroke="#fff" strokeWidth="6" />
          <path d="M200 315 L200 203 A112 112 0 0 1 312 315 Z" fill="#ef4444" />
          <path d="M200 315 L200 427 A112 112 0 0 1 88 315 Z" fill="#3b82f6" />
          <path d="M200 315 L88 315 A112 112 0 0 1 200 203 Z" fill="#22c55e" />
          <circle cx="200" cy="315" r="24" fill="#191b1f" />
          <polygon points="200,192 184,162 216,162" fill="#ffffff" />
        </>
      );
    case 'dont-fall':
      return (
        <>
          <polygon points="140,300 200,270 260,300 260,350 200,380 140,350" fill="#38bdf8" />
          <polygon points="75,360 125,335 175,360 175,405 125,430 75,405" fill="#0284c7" opacity="0.65" />
          <circle cx="200" cy="255" r="26" fill="#ff5722" />
        </>
      );
    case 'dodge-master':
      return (
        <>
          <circle cx="200" cy="340" r="34" fill="#76ff03" />
          <circle cx="115" cy="240" r="24" fill="#ffb800" />
          <circle cx="295" cy="260" r="26" fill="#f43f5e" />
          <circle cx="135" cy="400" r="22" fill="#38bdf8" />
        </>
      );
    case 'emoji-mystery':
      return (
        <>
          <circle cx="200" cy="325" r="95" fill="#7e22ce" opacity="0.35" stroke="#c084fc" strokeWidth="4" />
          <text x="150" y="338" textAnchor="middle" fontSize="54">🧊</text>
          <text x="250" y="338" textAnchor="middle" fontSize="54">☕</text>
        </>
      );
    case 'balloon-burst':
      return (
        <>
          <ellipse cx="200" cy="290" rx="78" ry="96" fill="#ec4899" />
          <circle cx="176" cy="272" r="8" fill="#111" />
          <circle cx="224" cy="272" r="8" fill="#111" />
          <path d="M200 388 Q185 430 210 470" stroke="#fff" strokeWidth="4" fill="none" />
        </>
      );
    case 'crazy-chef':
      return (
        <>
          <rect x="115" y="310" width="170" height="95" rx="16" fill="#64748b" />
          <ellipse cx="200" cy="310" rx="85" ry="20" fill="#94a3b8" />
          <circle cx="165" cy="265" r="22" fill="#ef4444" />
          <circle cx="235" cy="255" r="22" fill="#ffb800" />
        </>
      );
    case 'animal-race':
      return (
        <>
          <rect x="40" y="350" width="320" height="95" rx="12" fill="#15803d" />
          <line x1="40" y1="398" x2="360" y2="398" stroke="#fff" strokeOpacity="0.4" strokeWidth="4" />
          <text x="130" y="345" textAnchor="middle" fontSize="48">🐇</text>
          <text x="275" y="345" textAnchor="middle" fontSize="48">🦊</text>
        </>
      );

    default:
      return (
        <>
          <circle cx="200" cy="320" r="86" fill={game.accentColor} opacity="0.28" />
          <circle cx="200" cy="320" r="54" fill={game.accentColor} />
          <text x="200" y="338" textAnchor="middle" fontSize="48" fill="#ffffff">
            {game.emoji}
          </text>
        </>
      );
  }
}

export default function GameArt3D({ game, className = '' }: GameArtProps) {
  const pal = CATEGORY_PALETTES[game.category] ?? CATEGORY_PALETTES.arcade;

  return (
    <svg
      viewBox="0 0 400 600"
      preserveAspectRatio="xMidYMid slice"
      className={`w-full h-full select-none ${className}`}
      role="img"
      aria-label={`${game.name} 3D artwork`}
    >
      <defs>
        <linearGradient id={`bg-${game.slug}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={pal.top} />
          <stop offset="55%" stopColor={pal.mid} />
          <stop offset="100%" stopColor={pal.bot} />
        </linearGradient>
        <radialGradient id={`glow-${game.slug}`} cx="50%" cy="52%" r="48%">
          <stop offset="0%" stopColor={game.accentColor} stopOpacity="0.4" />
          <stop offset="100%" stopColor={game.accentColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="400" height="600" fill={`url(#bg-${game.slug})`} />
      <rect width="400" height="600" fill={`url(#glow-${game.slug})`} />

      {/* Subtle 3D floor perspective lines */}
      <g opacity="0.16" stroke={pal.grid} strokeWidth="1.5">
        <line x1="0" y1="520" x2="400" y2="520" />
        <line x1="0" y1="470" x2="400" y2="470" />
        <line x1="200" y1="360" x2="20" y2="600" />
        <line x1="200" y1="360" x2="140" y2="600" />
        <line x1="200" y1="360" x2="260" y2="600" />
        <line x1="200" y1="360" x2="380" y2="600" />
      </g>

      {/* Game-Specific Scene Illustration */}
      {renderGameScene(game)}

      {/* Top Floating Badge */}
      <g transform="translate(200, 96)">
        <circle cx="0" cy="0" r="44" fill="#ffffff" filter="drop-shadow(0 6px 16px rgba(0,0,0,0.35))" />
        <text x="0" y="14" textAnchor="middle" fontSize="40">
          {game.emoji}
        </text>
      </g>
    </svg>
  );
}
