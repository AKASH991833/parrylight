# Parrylight

**You have no weapon. Only a mirror.**

Parrylight is a fast arcade defence game that runs in the browser. A crystal core sits at the centre of the arena. Shard beasts circle it and fire. You control a segmented shard shield that orbits the core: every shot that hits the shield is reflected back at the enemy that fired it. Survive the waves, chain your deflections, and release the Surge when the meter fills.

**Play it:** https://akash991833.github.io/parrylight/

![Parrylight gameplay](screenshots/desktop-gameplay.png)

## How to play

| Action | Desktop | Mobile |
| --- | --- | --- |
| Aim the shield | Move the mouse (or arrow keys / A-D) | Drag anywhere on the screen |
| Release Surge | Space | Tap the SURGE button |
| Pause | P | Pause button |
| Mute | M | Speaker button |
| Restart | Click or Space when the run ends | Tap when the run ends |

- Your shield only covers about 56 degrees of the circle, and it takes time to swing around. That timing is the whole game.
- Deflected shots home in on the nearest enemy, so a good parry clears the thing that fired it.
- Consecutive deflections build a chain multiplier (up to x5) and charge the Surge meter. A Surge clears every hostile shot on screen and stuns the swarm.
- The core has three hearts. Every fifth wave it repairs one, up to four.
- No attack button, no ammo, no upgrades. The only thing you can do is turn their fire around.

## Features

- Original mechanics: a rotating arc shield is your only verb.
- Five enemy types (drone, swift, spread, spinner, brute) with different fire patterns, plus scaling waves.
- Endless score chase with chain multipliers, wave bonuses and a local best score.
- Procedural audio (WebAudio synthesis, no audio files) and a mute toggle.
- Fixed-timestep physics (120 Hz) so the game behaves the same at 60, 144 or 165 Hz.
- Responsive canvas: landscape desktop, 16:9 iframe sizes, tablet and portrait phones.
- No external requests, no fonts or images downloaded at runtime, no trackers, no ads.

## Tech

Plain HTML5 canvas and vanilla JavaScript. No frameworks, no build step, no dependencies. The whole build is under 250 KB.

```
index.html          entry point
style.css           page shell, buttons, safe-area handling
js/util.js          constants, math helpers, storage
js/audio.js         WebAudio sound effects and the ambient bed
js/entities.js      game state and simulation
js/render.js        all canvas drawing
js/main.js          input, main loop, self-test, trailer capture
assets/             Russo One font (SIL Open Font License)
covers/             store cover images (1920x1080, 800x1200, 800x800)
trailer/            preview videos (landscape and portrait)
cover.html          cover art renderer
screenshots/        gameplay and QA screenshots
```

## Run locally

Because the game loads a local font file, serve the folder over HTTP rather than opening `index.html` from disk:

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

## Tests

The game ships with a built-in self-test that exercises the simulation (deflection, core damage, enemy kills, Surge, wave progression, layout at the iframe sizes CrazyGames uses, and game over):

```
http://localhost:8080/?test=1
```

The page title and the `#testout` block report pass/fail. All 9 checks pass.

## Credits

- Code, art direction and audio: original work for this project. Every visual is drawn with canvas primitives, every sound is synthesised at runtime.
- Typeface: [Russo One](https://fonts.google.com/specimen/Russo+One) by Jovanny Lemonad, SIL Open Font License 1.1.

## License

MIT for the code. The font keeps its own OFL licence.
