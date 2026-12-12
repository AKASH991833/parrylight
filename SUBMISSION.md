# CrazyGames submission pack — Parrylight

Everything needed to fill in the form at https://developer.crazygames.com/submit.

## Basic details

- **Title:** Parrylight
- **Genre / category:** Arcade, Action, Casual
- **Tags:** arcade, defence, reflex, shield, waves, score-attack, one-more-try, neon, minimal, singleplayer
- **Orientation:** Both (portrait and landscape both playable)
- **Players:** Single player
- **Input:** Mouse, keyboard, touch
- **Age rating:** PEGI 12. Abstract geometric shapes, no blood, no gore, no gambling, no chat, no user-generated content, no external links.
- **Languages:** English (UI text is minimal and icon-supported)

## Short description (max ~200 characters)

You have no weapon, only a rotating shard shield. Deflect every shot back at the enemy that fired it. Chain parries, charge the Surge, and keep the crystal core alive.

## Long description

A crystal core sits at the centre of a dark arena. Shard beasts circle it and open fire. You cannot attack. All you control is a segmented shard shield that orbits the core, and a shield only covers part of the circle.

Every shot that lands on the shield is turned around and flies back at the enemy that fired it. Miss one and the core takes the hit.

- Aim the shield with the mouse, arrow keys, or a drag on touch screens.
- Chain deflections without a break to build a score multiplier up to x5.
- Fill the Surge meter, then release it to wipe every hostile shot off the screen and stun the swarm.
- Five enemy types with different fire patterns, from single aimed shots to three-way spreads and twin opposite shots.
- The core repairs one heart every fifth wave. Lose all hearts and the run is over.

Simple to learn, quick to restart, built for one more try.

## Controls

- Desktop: move the mouse to aim the shield. Arrow keys or A/D also rotate it. Space releases the Surge. P pauses. M mutes.
- Mobile: drag anywhere to aim the shield. Tap the SURGE button to release it. Tap the pause button to pause.

## Cover images (in `covers/`)

| File | Size | Required spec |
| --- | --- | --- |
| `cover-landscape.png` | 1920x1080 | Landscape 16:9 |
| `cover-portrait.png` | 800x1200 | Portrait 2:3 |
| `cover-square.png` | 800x800 | Square 1:1 |

All three share the same composition, palette and wordmark. The covers carry only the game title, no borders, no badges, no store icons, no "Play now" text.

## Preview videos (in `trailer/`)

| File | Size | Duration | Spec |
| --- | --- | --- | --- |
| `trailer-landscape.mp4` | 1920x1080 | 18.6 s | Landscape 1080p, 16:9 (mandatory) |
| `trailer-portrait.mp4` | 1080x1620 | 18.6 s | Portrait 1080p, 2:3 (mandatory) |

Both are silent, 30 fps, H.264, well under the 50 MB limit. Each opens on its matching static cover, then cuts straight into real gameplay recorded from the build (no mock-ups, no added text, no cursor, no black bars, no logo stings).

## Technical checklist against CrazyGames requirements

- Initial download: under 250 KB total (limit is 50 MB, 20 MB for mobile eligibility).
- File count: 16 files (limit 1500).
- Relative paths only; no absolute paths, no CDN calls at runtime.
- Runs in Chrome, Edge and Safari; canvas 2D only, no WebGL requirement.
- Consistent physics at any refresh rate (fixed 120 Hz timestep with accumulator).
- English UI, legible at 907x510, 800x450 and 1920x1080 with devicePixelRatio 1.
- Mouse, keyboard and touch all supported; no touch-detection-based UI switching.
- `user-select: none` on the body, no context menu, no text selection, no scroll.
- No custom fullscreen button (the platform provides fullscreen).
- No cross-promotion, no external links, no ads, no account login, no in-game purchases.
- Progress and best score stored in `localStorage` only.

## Notes for the submission form

- The build is Basic Launch ready: no CrazyGames SDK is bundled, so the total file size rule applies and everything is under 250 KB.
- For Full Launch, add the SDK (`https://sdk.crazygames.com/crazygames-sdk-v3.js`) and call `game.gameplayStart()` when the first wave spawns, `game.gameplayStop()` on pause and game over, and `game.happytime()` on a Surge. The audio mute button can be wired to the SDK mute setting. These hooks are not in the Basic build on purpose.
- Suggested "About the game" screenshot order: desktop gameplay, phone gameplay, Surge moment.

## QA evidence

`screenshots/` holds the captures used for the test report: desktop gameplay at 1366x768, phone gameplay at 800x450, portrait at 1080x1620, and the start screen at both sizes.
