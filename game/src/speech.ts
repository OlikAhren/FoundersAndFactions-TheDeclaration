// Reading a passage aloud with the voice already on the machine.
//
// Chrome and every other browser can speak text with no engine to download and no
// file to fetch, so a passage can be read to a student for nothing. The browser's
// voices differ from machine to machine; this picks the best English one it can find.
//
// Chrome has a long-standing fault where it stops speaking after about fifteen
// seconds, so the text is read in pieces and the reader is nudged while it works.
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

/**
 * How good a voice sounds. The browser's own voices range from a flat speaking
 * robot to a voice made by a speech model, and the name usually says which is which.
 */
function voiceScore(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase()
  let score = 0
  // The voices made by a speech model are the ones that sound like a person.
  if (/natural|neural|premium|enhanced|siri/.test(name)) score += 50
  // Google's own voices are the next best, and Chrome has them on every machine.
  if (/google/.test(name)) score += 30
  // A local voice is already on the machine; a network one may need downloading.
  if (v.localService) score += 15
  return score
}

/** The voice that suits a passage best: an English one, and the clearest of those. */
function bestVoice(): SpeechSynthesisVoice | null {
  if (!voices.length) refreshVoices()
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  if (!english.length) return null
  let best = english[0]
  let bestScore = voiceScore(best)
  for (const v of english) {
    const s = voiceScore(v)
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

/** Is something being read aloud at the moment? */
export function isSpeaking(): boolean {
  if (typeof window === 'undefined' || !window.speechSynthesis) return false
  return window.speechSynthesis.speaking || window.speechSynthesis.pending
}

/**
 * Read a passage aloud. Returns false when the browser has no speech at all.
 */
export function speak(text: string, rate = 1): boolean {
  if (typeof window === 'undefined' || !window.speechSynthesis || !text.trim()) return false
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
