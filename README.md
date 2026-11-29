# EMBER CLASH — a two-player fighting game

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/stfu-onad/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/stfu-onad/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

**EMBER CLASH** is an original two-player fighting game that runs offline in
a desktop browser from static files. Two fighters share one screen and one
keyboard: **RUE the ember fox** against **BAYU the stone badger**, best of
three 60-second rounds in a sunset arena.

## How to play

Serve the game and open http://localhost:8080:

```sh
node serve.ts
```

| | Player 1 — RUE | Player 2 — BAYU |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S (hold) | ↓ (hold) |
| Jab (fast, short) | F | , |
| Kick (slow, long) | G | . |
| Special (costs 50 EMBER) | H | / |

Land hits to charge your EMBER meter; blocking stops damage (1 chip).
First to 2 rounds wins the match. Press Enter to start, Enter again for a
rematch, M to mute. `?demo=1` runs an AI-vs-AI attract match.

## What is in the game

- Two distinct fighters with their own stats, reach and moves: Rue is
  fast with a quick jab, Bayu is heavy with a long-reaching kick.
- Jab, kick and a meter-powered projectile special, each with its own
  startup, active and recovery frames; block, jump and hitstun.
- Hit-stop freeze frames, hit sparks, damage numbers, combo counter,
  screen shake, KO slow-motion and a round/match winner flow.
- Synthesised WebAudio sound effects — no audio files, no network.
- A sunset arena drawn in code: layered mountains, a stone platform,
  flickering braziers and drifting embers.

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `src/`).
  `src/` is split by job: `input.js` (keyboard), `fighter.js` (fighters
  and their vector art), `combat.js` (hits, projectiles, particles),
  `stage.js` (arena), `ai.js` (demo brain), `audio.js` (synth SFX),
  `main.js` (loop, rounds, HUD, screens).
- `screenshots/` — 3–4 real renders of the game in a browser.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` with `vendor/makefun-game.ts`.
- `serve.ts` — a tiny static server for local play-testing.

Entry for the [best two-player fighting game bounty](https://make.fun/c/best-two-player-fighting-game-20261129-1200) on make.fun.
