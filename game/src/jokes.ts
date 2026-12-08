// The funny lines the game shows while it waits: one while the map loads, one when the
// Hall of Fame is still empty. Each visit picks a different one.

export const LOADING_LINES = [
  'Slowly unrolling the map…',
  "Checking the back of the map for invisible clues...",
  "Redrawing the map's borders (and ignoring the King's feedback)...",
  'Signing the terms and conditions with a very large quill...',
  "Checking Delaware traffic... and it's looking pretty icy.",
  'Taxing your graphics card without representation...',
  '3D World Buffering... Life, Liberty, and the Pursuit of High Frame Rates.',
  'Please hold your fire until you see the whites of their progress bars.',
  'Downsizing the British Empire...',
  'Drafting the Terms of Service (John Hancock will sign without reading)...',
  'Reticulating parchment...',
  'Re-Drawing tiny Founding Fathers...',
]

export const HALL_LINES = [
  'Convince the colonies, or hang separately.',
  'Making history is easy. Getting 13 guys to agree is the hard part.',
  'Give me liberty, or give me at least 9 out of 13 votes!',
  'Rally the Delegates before King George unfriends you.',
  'History is written by the winners. Assuming they actually show up to vote.',
  'Fifty-six signatures. Thirteen colonies. Zero chill. Get to it!',
  "Bestie, ya gotta lock-in and get way more delegate votes if you're trying to catch this dub. no cap. fr fam.",
  "Can you unite a nation that can't even agree on a lunch break?",
  'Balance the budget, stock supplies, and buy enough votes to commit treason!',
]

/** Picks one line at random from a list. */
export function pickOne(lines: string[]): string {
  return lines[Math.floor(Math.random() * lines.length)]
}
