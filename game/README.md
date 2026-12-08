# The Declaration (1776) — 3D

*Founders & Factions — History wasn't written. It was negotiated.*

The 3D tycoon conversion of the Declaration Game lives here.

The original text-based game is preserved, frozen, in `../legacy/text-game/` — it is the
complete game as it stood when the 3D conversion began, and it remains playable at
https://olikahren.github.io/1776TheRoadToIndependence/

## Design goals

- Top-down 3D at a 45-degree angle: a coastal map of the thirteen colonies.
- Textured mountains, ocean and trees; postal riders riding between colonies.
- The Committee of Five's location on the map.
- British troops and storms appear as bad-luck events; ships cross the Atlantic.
- Background music and sound effects.
- Intro, cutaway and demo videos.
- Plays in a web browser on low-powered classroom Chromebooks.
- All game data stored on the player's own computer — no server, no accounts.

## Status

Engine and asset pipeline not yet chosen. See the repository README for the options
under consideration.

## Working notes

- **Files in `game/public/` must be referenced through `import.meta.env.BASE_URL`** (as in
  `terrain.ts` for `landmask.png` and `palette.ts` for `palette.json`). The site is served
  from a GitHub Pages sub-path, so a root-relative `'/flags/gadsden.png'` resolves to the
  domain root, 404s on the live site, and quietly leaves the fallback art on screen even
  though the dev server renders it fine. Always verify a public asset on the live URL.
