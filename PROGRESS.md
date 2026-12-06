# LOLLOOP Pass 2 Progress Checklist

## Step 0: Recover
- [x] Audit `git status`, `npm run lint`, `npm run build`
- [x] Fix merge conflict markers in `lib/engine/index.ts` and `lib/engine/quality.ts`
- [x] Clean `npm run lint`, `npm run test` (26/26), `npm run build`
- [x] Create `PROGRESS.md` and commit clean baseline

## Core Engine & Platform Tasks
- [x] 1. `lib/engine/loop.ts`: fixed timestep loop (60Hz, accumulator, max 5 substeps, pause on tab hidden)
- [x] 2. `lib/engine/fullscreen.ts` + `components/game/FullscreenPrompt.tsx`: "Fullscreen" / "Play here" modal, remember choice (`lolloop.fullscreen`), webkit + iOS 100dvh pseudo-fullscreen, pause on exit, F key & HUD toggle, hide navbar/footer/ads while fullscreen
- [x] 3. `components/game/GameShell.tsx`: loading, countdown, pause, gameover, results, restart, mute, fullscreen, React ErrorBoundary, `GameDefinition` interface (`init`, `update`, `render`, `onInput`, `dispose`)
- [x] 4. `lib/engine/scene.ts`: `createGameScene()` with ACESFilmic, DPR cap 2, PCF soft shadows, lighting presets (`day`, `sunset`, `neon`/`nightNeon`, `underwater`, `space`, `haunted`), environment map (`RoomEnvironment`), fog, and `disposeScene()`
- [x] 5. `lib/engine/quality.ts`: low/medium/high presets, auto-downgrade if FPS < 45 for 2s wired into scene loop, saved choice
- [x] 6. `lib/engine/vfx.ts`: particles, screen shake, hit-stop, camera easing
- [x] 7. `lib/assets/loader.ts`: GLTFLoader + Draco, cache, progress callback, SkeletonUtils clone (no `any`)
- [x] 8. `lib/characters/`: Ember and Glacio procedural/GLB characters with `AnimationController` (idle, run, jump, hit, win, lose)
- [x] 9. `lib/games/registry.ts` (matching all 50 canonical slugs, no `any`) + `app/api/scores/route.ts` anti-cheat max-score-per-second validation
- [x] 10. Vitest unit tests for pure logic (rng, fsm, anti-cheat, quality, vfx easing, registry)

## Game Migration Batches (5 games per batch)
### Batch 1
- [x] Tic Tac Toe Battle (`tic-tac-toe` / `TicTacToeBattle3D.tsx`)
- [x] Don't Press It (`dont-press-it` / `DontPressIt3D.tsx`)
- [x] Tap War (`tap-war` / `TapWar3D.tsx`)
- [x] Reaction Master (`reaction-master` / `ReactionMaster3D.tsx`)
- [x] Memory Match (`memory-match` / `MemoryMatch3D.tsx`)
- [x] `CREDITS.md`

### Remaining
- [ ] Migrate remaining 45 games in 5-game batches (using Batch 1 + `GameShell` + `createGameScene` + `lib/characters`)
