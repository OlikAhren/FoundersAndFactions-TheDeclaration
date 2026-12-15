// The background music: the Founders & Factions loop, played under the whole map.
//
// The track is the owner's own recording, shipped with the game as a public asset and loaded
// through BASE_URL, because the site lives under a GitHub Pages sub-path where a root-relative
// '/audio/...' would 404.
//
// Browsers refuse to start audio until the player has interacted with the page, so the music
// waits for the first click, tap or key press and then starts. The volume comes from the
// game's own Music setting, so the slider in the menu controls it.
import { useGameState } from './gameState'

const MUSIC_SRC = import.meta.env.BASE_URL + 'audio/founders-and-factions-loop.mp3'

let el: HTMLAudioElement | null = null
let started = false

/** The music volume the player hears, 0 to 1: their slider, unless it is muted. */
function musicVolume(): number {
  const audio = useGameState.getState().audio
  return audio.musicMuted ? 0 : audio.music
}

/** The audio element, created on first use. */
function audioEl(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null
  if (!el) {
    el = new Audio(MUSIC_SRC)
    el.loop = true
    el.preload = 'auto'
    el.volume = musicVolume()
  }
  return el
}

/** Try to start the music. Browsers may refuse if the player has not interacted yet. */
export function startMusic(): void {
  if (started) return
  const a = audioEl()
  if (!a) return
  started = true
  a.volume = musicVolume()
  // A rejected promise just means the browser is still waiting for a gesture; the listener
  // below will try again on the next one.
  void a.play().catch(() => {
    started = false
  })
}

/** Keep the playing music in step with the Music slider and its mute box. */
export function setMusicVolume(value: number): void {
  const a = el
  if (!a) return
  const audio = useGameState.getState().audio
  a.volume = audio.musicMuted ? 0 : Math.min(1, Math.max(0, value))
  // Raising the slider from silence should start the music too.
  if (a.volume > 0 && a.paused) void a.play().catch(() => undefined)
}

/** Stop the music outright (used when the page is hidden for a while). */
export function pauseMusic(): void {
  el?.pause()
}

export function resumeMusic(): void {
  const a = el
  if (!a || !started) return
  void a.play().catch(() => undefined)
}
