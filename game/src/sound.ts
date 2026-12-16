// The game's sound effects, synthesised in the browser so the project ships no audio files.
//
// Three effects are needed by the travel scenes: a horse riding (hoofbeats on the road), the
// Committee's carriage and buggy (hoofbeats with the rumble of the wheels), and a skirmish
// with the British (a clash of steel and the boom of a cannon).
import { useGameState } from './gameState'

let ctx: AudioContext | null = null

/** The shared audio context, created on first use and resumed if the browser suspended it. */
function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** The sound-effects volume the player hears: their slider, unless it is muted. */
function volume(): number {
  const audio = useGameState.getState().audio
  return audio.sfxOn ? audio.sfx : 0
}

/** A short burst of white noise, used for the hooves and the clash of steel. */
function noise(c: AudioContext, at: number, seconds: number, gain: number, tone = 1): void {
  const frames = Math.max(1, Math.floor(c.sampleRate * seconds))
  const buffer = c.createBuffer(1, frames, c.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames)
  const src = c.createBufferSource()
  src.buffer = buffer
  const filter = c.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 900 * tone
  filter.Q.value = 0.8
  const g = c.createGain()
  g.gain.setValueAtTime(gain, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
  src.connect(filter).connect(g).connect(c.destination)
  src.start(at)
  src.stop(at + seconds + 0.02)
}

/** A low thump, the body of a hoof striking the ground. */
function thump(c: AudioContext, at: number, gain: number, pitch = 90): void {
  const osc = c.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(pitch, at)
  osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, at + 0.09)
  const g = c.createGain()
  g.gain.setValueAtTime(gain, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14)
  osc.connect(g).connect(c.destination)
  osc.start(at)
  osc.stop(at + 0.18)
}

/** One hoof step: a click and a thump. */
function hoof(c: AudioContext, at: number, gain: number): void {
  noise(c, at, 0.05, gain * 0.5, 1.6)
  thump(c, at, gain, 80 + Math.random() * 20)
}

/** A line of hooves at a gallop, for `durationMs`. */
function hoofbeatLine(c: AudioContext, at: number, durationMs: number, gain: number, gapMs: number): void {
  const end = at + durationMs / 1000
  let t = at
  while (t < end) {
    hoof(c, t, gain)
    // A gallop is two beats close together, then a pause.
    hoof(c, t + gapMs / 1000 / 2, gain * 0.8)
    t += gapMs / 1000
  }
}

/**
 * A short, dry tick: the sound of a button being pressed.
 */
export function playClick(): void {
  const c = audio()
  const v = volume()
  if (!c || v <= 0.001) return
  const t = c.currentTime + 0.01
  // A mouse button: the press, low and dull, and the release, higher and brighter.
  const tick = (at: number, noiseTone: number, from: number, to: number, gain: number) => {
    // The tick itself: a very short burst of noise.
    noise(c, at, 0.016, gain * v, noiseTone)
    // The body of it: a short knock that falls away.
    const osc = c.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(from, at)
    osc.frequency.exponentialRampToValueAtTime(to, at + 0.03)
    const g = c.createGain()
    g.gain.setValueAtTime(gain * v, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.035)
    osc.connect(g).connect(c.destination)
    osc.start(at)
    osc.stop(at + 0.05)
  }
  // The depress, and then the release a little after it.
  tick(t, 3.2, 760, 430, 0.1)
  tick(t + 0.026, 5.6, 1750, 1050, 0.076)
}

/**
 * The sound of a postal rider setting off: the owner's own recording of a rider on the road.
 *
 * The recording ships with the game as a public asset and is loaded through BASE_URL, because
 * the site lives under a GitHub Pages sub-path where a root-relative '/audio/...' would 404.
 */
let riderEl: HTMLAudioElement | null = null

export function playHorseRider(): void {
  if (typeof window === 'undefined') return
  const v = volume()
  if (v <= 0.001) return
  if (!riderEl) {
    riderEl = new Audio(import.meta.env.BASE_URL + 'audio/horse-rider.mp3')
    riderEl.preload = 'auto'
  }
  riderEl.volume = Math.min(1, Math.max(0, v))
  riderEl.currentTime = 0
  void riderEl.play().catch(() => undefined)
}

/**
 * The Committee's carriage and buggy on the road: the owner's own recording, played when the
 * buggy sets out for another colony.
 */
let buggyEl: HTMLAudioElement | null = null

export function playHorseAndBuggy(): void {
  if (typeof window === 'undefined') return
  const v = volume()
  if (v <= 0.001) return
  if (!buggyEl) {
    buggyEl = new Audio(import.meta.env.BASE_URL + 'audio/horse-and-buggy.mp3')
    buggyEl.preload = 'auto'
  }
  // The buggy is heard a little louder than the other effects.
  buggyEl.volume = Math.min(1, Math.max(0, v * 1.2))
  buggyEl.currentTime = 0
  void buggyEl.play().catch(() => undefined)
}

/**
 * The crowd's reaction to a public debate: a cheer when it went well, a shrug when it was
 * neither one thing nor the other, and a groan when it went badly.
 *
 * The owner's own recordings, played when the debate's result pops up in the corner of the map.
 */
const DEBATE_REACTIONS: Record<'good' | 'neutral' | 'bad', string> = {
  good: 'audio/hooray.mp3',
  neutral: 'audio/meh.mp3',
  bad: 'audio/boo.mp3',
}
/** How loud each reaction is, as a share of the sound-effects setting. */
const DEBATE_REACTION_LEVEL: Record<'good' | 'neutral' | 'bad', number> = {
  good: 0.8,
  neutral: 0.8,
  bad: 0.6, // the groan is heard a quarter quieter than the rest
}
const reactionEls: Partial<Record<'good' | 'neutral' | 'bad', HTMLAudioElement>> = {}

export function playDebateReaction(outcome: 'good' | 'neutral' | 'bad'): void {
  if (typeof window === 'undefined') return
  const v = volume()
  if (v <= 0.001) return
  let el = reactionEls[outcome]
  if (!el) {
    el = new Audio(import.meta.env.BASE_URL + DEBATE_REACTIONS[outcome])
    el.preload = 'auto'
    reactionEls[outcome] = el
  }
  // The reaction is heard a little softer than the other effects.
  el.volume = Math.min(1, Math.max(0, v * DEBATE_REACTION_LEVEL[outcome]))
  el.currentTime = 0
  void el.play().catch(() => undefined)
}

/**
 * The delegate's own reaction to the response the player chose: pleased by a good one,
 * unmoved by a middling one, and put out by a bad one.
 *
 * The owner's own recordings, played as the letter is sent or the meeting is held.
 */
const APPROACH_REACTIONS: Record<string, string> = {
  good: 'audio/happy.mp3',
  neutral: 'audio/yawn.mp3',
  bad: 'audio/sad.mp3',
  // The special approach for a great patriot is a good one.
  legend: 'audio/happy.mp3',
}
const approachEls: Record<string, HTMLAudioElement> = {}

export function playApproachReaction(band: string): void {
  if (typeof window === 'undefined') return
  const v = volume()
  if (v <= 0.001) return
  const file = APPROACH_REACTIONS[band] ?? APPROACH_REACTIONS.neutral
  let el = approachEls[file]
  if (!el) {
    el = new Audio(import.meta.env.BASE_URL + file)
    el.preload = 'auto'
    approachEls[file] = el
  }
  el.volume = Math.min(1, Math.max(0, v * 0.8))
  el.currentTime = 0
  void el.play().catch(() => undefined)
}

/**
 * The British column on the road: the owner's own recording, played when the troops
 * intercept a rider or the Committee's buggy.
 */
let militaryEl: HTMLAudioElement | null = null

export function playMilitary(): void {
  if (typeof window === 'undefined') return
  const v = volume()
  if (v <= 0.001) return
  if (!militaryEl) {
    militaryEl = new Audio(import.meta.env.BASE_URL + 'audio/military.mp3')
    militaryEl.preload = 'auto'
  }
  militaryEl.volume = Math.min(1, Math.max(0, v * 0.8))
  militaryEl.currentTime = 0
  void militaryEl.play().catch(() => undefined)
}

/**
 * A horse riding along the road: hoofbeats over `durationMs`.
 */
export function playHoofbeats(durationMs = 3000): void {
  const c = audio()
  const v = volume()
  if (!c || v <= 0.001) return
  const t = c.currentTime + 0.05
  hoofbeatLine(c, t, durationMs, 0.22 * v, 420)
}

/**
 * The Committee's carriage and buggy: hooves plus the rumble of the wheels.
 */
export function playCarriageRide(durationMs = 3000): void {
  const c = audio()
  const v = volume()
  if (!c || v <= 0.001) return
  const t = c.currentTime + 0.05
  hoofbeatLine(c, t, durationMs, 0.18 * v, 520)
  // The rumble of the wheels under the hoofbeats.
  const osc = c.createOscillator()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(58, t)
  const filter = c.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 260
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(0.07 * v, t + 0.3)
  g.gain.setValueAtTime(0.07 * v, t + durationMs / 1000 - 0.4)
  g.gain.linearRampToValueAtTime(0.0001, t + durationMs / 1000)
  osc.connect(filter).connect(g).connect(c.destination)
  osc.start(t)
  osc.stop(t + durationMs / 1000 + 0.1)
}

/**
 * A skirmish: the clash of steel and the boom of a cannon.
 */
export function playBattle(_durationMs = 2500): void {
  const c = audio()
  const v = volume()
  if (!c || v <= 0.001) return
  const t = c.currentTime + 0.05
  // The clash of steel.
  for (let i = 0; i < 9; i++) {
    const at = t + i * 0.11 + Math.random() * 0.05
    noise(c, at, 0.16, 0.2 * v, 2.2 + Math.random())
    thump(c, at, 0.06 * v, 120 + Math.random() * 40)
  }
  // The cannon.
  const at = t + 0.35
  const osc = c.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(120, at)
  osc.frequency.exponentialRampToValueAtTime(38, at + 0.7)
  const g = c.createGain()
  g.gain.setValueAtTime(0.34 * v, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.9)
  osc.connect(g).connect(c.destination)
  osc.start(at)
  osc.stop(at + 1)
  noise(c, at, 0.5, 0.16 * v, 0.35)
}
