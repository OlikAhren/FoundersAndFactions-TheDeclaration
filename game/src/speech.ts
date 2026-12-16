// Reading a passage aloud with the voice already on the machine.
//
// Chrome and every other browser can speak text with no engine to download and no
// file to fetch, so a passage can be read to a student for nothing. The browser's
// voices differ from machine to machine; this picks the best English one it can find,
// or the one the player has chosen.
//
// Chrome has a long-standing fault where it stops speaking after about fifteen
// seconds, so the text is read in pieces and the reader is nudged while it works.
import { useEffect, useState } from 'react'
import { useGameState } from './gameState'

let voices: SpeechSynthesisVoice[] = []

function refreshVoices(): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  voices = window.speechSynthesis.getVoices()
}

// The list of voices arrives asynchronously in Chrome, so ask for it and listen for it.
if (typeof window !== 'undefined' && window.speechSynthesis) {
  refreshVoices()
  window.speechSynthesis.onvoiceschanged = refreshVoices
}

export interface VoiceOption {
  /** The voice's name, which is also how it is remembered between visits. */
  name: string
  /** The language the voice reads, as the browser names it. */
  lang: string
}

/** The voice the game reads with unless the player chooses another. */
export const PREFERRED_VOICE = 'Google UK English Male'

/**
 * How good a voice sounds. The browser's own voices range from a flat speaking
 * robot to a voice made by a speech model, and the name usually says which is which.
 */
function voiceScore(name: string): number {
  const n = name.toLowerCase()
  let score = 0
  // The voices made by a speech model are the ones that sound like a person.
  if (/natural|neural|premium|enhanced|siri/.test(n)) score += 50
  // Google's own voices are the next best, and Chrome has them on every machine.
  if (/google/.test(n)) score += 30
  return score
}

/** Every English voice the machine has, best first. */
export function listVoices(): VoiceOption[] {
  if (typeof window === 'undefined' || !window.speechSynthesis) return []
  if (!voices.length) refreshVoices()
  const list = voices
    .filter((v) => v.lang.toLowerCase().startsWith('en'))
    .map((v) => ({ name: v.name, lang: v.lang }))
    .sort((a, b) => voiceScore(b.name) - voiceScore(a.name))
  // The voice the game reads with by default is shown first among the voices.
  const preferred = list.findIndex((v) => v.name === PREFERRED_VOICE)
  if (preferred > 0) list.unshift(...list.splice(preferred, 1))
  return list
}

/** The voices the player can choose between, best first. */
export function useVoiceOptions(): VoiceOption[] {
  const [options, setOptions] = useState<VoiceOption[]>([])
  useEffect(() => {
    const read = () => setOptions(listVoices())
    read()
    if (typeof window === 'undefined' || !window.speechSynthesis) return
    window.speechSynthesis.addEventListener?.('voiceschanged', read)
    // Some browsers fill the list in without ever raising the event.
    const poll = window.setInterval(read, 1500)
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', read)
      window.clearInterval(poll)
    }
  }, [])
  return options
}

/** The voice to read with: the one the player chose, or the best one available. */
function bestVoice(): SpeechSynthesisVoice | null {
  if (!voices.length) refreshVoices()
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  if (!english.length) return null
  const chosen = useGameState.getState().audio.voice
  if (chosen) {
    const picked = english.find((v) => v.name === chosen)
    if (picked) return picked
  }
  // The house voice, where the machine has it.
  const preferred = english.find((v) => v.name === PREFERRED_VOICE)
  if (preferred) return preferred
  // Otherwise the clearest voice there is.
  let best = english[0]
  let bestScore = voiceScore(best.name) + (best.localService ? 15 : 0)
  for (const v of english) {
    const s = voiceScore(v.name) + (v.localService ? 15 : 0)
    if (s > bestScore) {
      best = v
      bestScore = s
    }
  }
  return best
}

/**
 * The text is read in pieces: Chrome cuts a long reading off after about fifteen
 * seconds, and shorter pieces also let the voice breathe between sentences.
 */
function pieces(text: string): string[] {
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text]
  const out: string[] = []
  let current = ''
  for (const s of sentences) {
    if (current && (current + s).length > 220) {
      out.push(current.trim())
      current = s
    } else {
      current += s
    }
  }
  if (current.trim()) out.push(current.trim())
  return out
}

let keepAlive: number | null = null

function stopKeepAlive(): void {
  if (keepAlive !== null) {
    window.clearInterval(keepAlive)
    keepAlive = null
  }
}

/** Stop reading. */
export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  stopKeepAlive()
  window.speechSynthesis.cancel()
}

/**
 * The lines a new voice is asked to read, so the player can hear it before they
 * choose to keep it.
 */
export const VOICE_SAMPLES = [
  'Testing, testing... We hold these levels to be self-evident, that all frequencies are created equal, except my treble, which requires a slight boost.',
  'Check one, check two... I cannot tell a lie, the feedback on this monitor is atrocious.',
  "Is this contraption grounded? I didn't fly a kite in a lightning storm just to get electrocuted in Philadelphia.",
  'Mic check, one-two. I am not throwing away my shot, nor am I repeating my verse if you did not hit record.',
  'Testing... Can you turn me up? I want my vocals to be loud enough that King George can hear them without his hearing aid.',
]

/** Read one of the sample lines in the voice the player has just chosen. */
export function speakVoiceSample(): void {
  const sample = VOICE_SAMPLES[Math.floor(Math.random() * VOICE_SAMPLES.length)]
  speak(sample)
}

/**
 * Read a passage aloud. Returns false when the browser has no speech at all, or
 * when the sound effects are turned off, since the reading follows their volume.
 */
export function speak(text: string, rate = 1): boolean {
  if (typeof window === 'undefined' || !window.speechSynthesis || !text.trim()) return false
  const audio = useGameState.getState().audio
  if (!audio.sfxOn || audio.sfx <= 0) return false
  stopSpeaking()
  const voice = bestVoice()
  for (const piece of pieces(text)) {
    const u = new SpeechSynthesisUtterance(piece)
    // A voice that the browser will not accept is no reason to stay silent.
    try {
      if (voice) u.voice = voice
    } catch {
      /* the browser's own default will do */
    }
    u.lang = voice?.lang ?? 'en-US'
    u.rate = rate
    u.pitch = 1
    // The reading is at the volume the sound effects are set to.
    u.volume = Math.min(1, Math.max(0, audio.sfx))
    window.speechSynthesis.speak(u)
  }
  // The nudge that keeps Chrome from cutting the reading short.
  keepAlive = window.setInterval(() => {
    const s = window.speechSynthesis
    if (!s.speaking && !s.pending) {
      stopKeepAlive()
      return
    }
    s.pause()
    s.resume()
  }, 9000)
  return true
}
