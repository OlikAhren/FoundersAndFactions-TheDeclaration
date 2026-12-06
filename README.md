# Founders & Factions — The Declaration (1776)

> History wasn't written. It was negotiated.

**Franchise:** Founders & Factions
**Title:** The Declaration (1776)

A strategy game about persuading the delegates of the thirteen colonies to support
independence in June and July 1776. Players write letters and travel to meet delegates,
and each approach either helps or hurts that delegate's support for independence.

This repository holds the **3D conversion** of the game, and preserves the complete
**original text-based game** for reference. It is the first title in the *Founders &
Factions* series.

## Layout

| path | what it is |
|------|------------|
| `game/` | the 3D game — the active development target |
| `legacy/text-game/` | the finished text-based game, frozen as it stood at the start of the 3D conversion |

## The original text-based game

It is a complete, playable game — not a sketch. It shipped as a beta and remains live at:

**https://olikahren.github.io/1776TheRoadToIndependence/**

What it contains:

- All 64 delegates of the thirteen colonies, each with a biography, a personality profile
  and a starting level of support for independence.
- Three difficulty settings (Common Sense / Easy, Don't Tread on Me / Medium,
  The British are Coming / Hard, Join or Die / Extreme!) requiring 7, 9, 12 and 13 green
  colonies respectively.
- Letters by postal rider (cost: $1 per day of travel, paid from the target colony's
  postal subsidies) and private meetings ($3 per day, paid from the Committee of Five's
  funds, and you travel there).
- Each delegate offers three or four approaches. The wording is written for the player,
  the roll behind each one is a visible range, and the options are shuffled every time
  so the best answer cannot be found by position.
- Travel events: storms, bad roads, lost time, and good fortune.
- A Hall of Fame of recorded victories on the player's own machine.
- All saves are stored locally in the browser — no server, no account, no data leaves
  the device.

## The 3D conversion

Goal: a modern tycoon-style game with a top-down 3D view at a 45-degree angle — a coastal
map of the thirteen colonies with textured mountains, ocean and trees, postal riders riding
between states, the Committee of Five's location marked, British troops and storms
appearing as bad luck, and ships crossing the Atlantic — with background music, sound
effects, and intro, cutaway and demo videos.

It must run in a web browser on low-powered classroom Chromebooks, and keep storing game
data on the player's own computer.

See `game/README.md` for the working notes.

## Credits

**Game design and coding:** Olik Ahren

## Licences

Third-party assets and packages carry their own licences; see `legacy/text-game/CREDITS.md`
for the text-based game's attributions.
