// The playable game's own state: the difficulty in force, the Committee of Five's funds, the
// date on the calendar and the Hall of Fame. It follows the text game (1776: The Road To
// Independence) rule for rule, so a player moving between the two sees the same numbers.
import { create } from 'zustand'
import { useGameStore, STARTING_COLONY_STATS, type ColonyStats } from './gameStore'

export type DifficultyKey = 'easy' | 'medium' | 'hard' | 'extreme'

export interface Difficulty {
  key: DifficultyKey
  /** The nickname the game gives this difficulty. */
  label: string
  /** The tier name shown in the menu. */
  tier: string
  /** How many colonies must be green to win on this difficulty. */
  requiredGreenColonies: number
}

/** The four difficulties, exactly as the text game defines them. */
export const DIFFICULTIES: Record<DifficultyKey, Difficulty> = {
  easy: { key: 'easy', label: 'Common Sense', tier: 'Easy', requiredGreenColonies: 7 },
  medium: { key: 'medium', label: "Don't Tread on Me", tier: 'Medium', requiredGreenColonies: 9 },
  hard: { key: 'hard', label: 'The British are Coming!', tier: 'Hard', requiredGreenColonies: 12 },
  extreme: { key: 'extreme', label: 'Join or Die!', tier: 'Extreme!', requiredGreenColonies: 13 },
}

export const DIFFICULTY_ORDER: DifficultyKey[] = ['easy', 'medium', 'hard', 'extreme']

/** The thirteen colonies. */
export const TOTAL_COLONIES = 13

/** The first day of play, and the day the colonies must have voted to win. */
export const START_DATE = 'June 7, 1776'
export const DEADLINE_DATE = 'July 2, 1776'

/** The Committee of Five starts with a thousand dollars to spend. */
export const STARTING_FUNDS = 1000
export const MAX_FUNDS = 1000
/**
 * What a private meeting costs the Committee of Five for each day of travel. The five men
 * maintained a household on the road, and these figures follow the era's costs.
 */
export const MEET_COST_PER_DAY = 30

/** One entry in the Hall of Fame. The shape matches the text game's ledger. */
export interface LedgerEntry {
  name: string
  date: string
  greenColonies: number
  difficultyLabel: string
  difficultyTier?: string
  remainingSubsidies: number
  personalFunds: number
  recordedAt?: string
}

const LEDGER_KEY = 'declaration1776-ledger'
const AUDIO_KEY = 'declaration1776-audio'

/** Read the Hall of Fame out of local storage; the text game writes the same list. */
export function readLedger(): LedgerEntry[] {
  try {
    if (typeof window === 'undefined') return []
    const raw = window.localStorage.getItem(LEDGER_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((e) => e && typeof e === 'object' && typeof e.name === 'string')
  } catch {
    return []
  }
}

/** Write the Hall of Fame back to local storage, keeping the newest hundred records. */
export function writeLedger(entries: LedgerEntry[]): boolean {
  try {
    if (typeof window === 'undefined') return false
    window.localStorage.setItem(LEDGER_KEY, JSON.stringify(entries.slice(-100)))
    return true
  } catch {
    return false
  }
}

/** The player's volume settings, remembered between sessions. */
export interface AudioSettings {
  /** Music volume, 0 to 1. */
  music: number
  /** Sound effect volume, 0 to 1. */
  sfx: number
  /** True when the music is on; the slider keeps its value for when it is turned back on. */
  musicOn: boolean
  /** True when the sound effects are on; the slider keeps its value for when they return. */
  sfxOn: boolean
  /** The name of the voice that reads passages aloud; blank means the best one available. */
  voice: string
}

export const DEFAULT_AUDIO: AudioSettings = { music: 0.17, sfx: 0.76, musicOn: true, sfxOn: true, voice: '' }

/** Read the saved volume settings, falling back to the defaults. */
export function readAudio(): AudioSettings {
  try {
    if (typeof window === 'undefined') return { ...DEFAULT_AUDIO }
    const raw = window.localStorage.getItem(AUDIO_KEY)
    if (!raw) return { ...DEFAULT_AUDIO }
    const parsed = JSON.parse(raw)
    return {
      music: typeof parsed?.music === 'number' ? Math.min(1, Math.max(0, parsed.music)) : DEFAULT_AUDIO.music,
      sfx: typeof parsed?.sfx === 'number' ? Math.min(1, Math.max(0, parsed.sfx)) : DEFAULT_AUDIO.sfx,
      musicOn: parsed?.musicOn !== false,
      sfxOn: parsed?.sfxOn !== false,
      voice: typeof parsed?.voice === 'string' ? parsed.voice : '',
    }
  } catch {
    return { ...DEFAULT_AUDIO }
  }
}

/** Save the volume settings. */
export function writeAudio(settings: AudioSettings): void {
  try {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(AUDIO_KEY, JSON.stringify(settings))
  } catch {
    /* a full or blocked store is not worth complaining about */
  }
}

/** A date string moved by a number of days (negative goes back), in the game's own date format. */
export function shiftDate(date: string, days: number): string {
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return date
  d.setDate(d.getDate() + days)
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

/** How much of the calendar has been used, as a fraction from 0 to 1. */
export function timelineProgress(currentDate: string): number {
  const start = new Date(START_DATE).getTime()
  const end = new Date(DEADLINE_DATE).getTime()
  const now = new Date(currentDate).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(now)) return 0
  if (end <= start) return 0
  return Math.min(1, Math.max(0, (now - start) / (end - start)))
}

/** How many colonies are green: at least half of a colony's delegates fully support it. */
export function greenColonyCount(stats: Record<string, ColonyStats>): number {
  return Object.values(stats).filter((s) => {
    const [green, total] = s.support
    if (!total) return false
    return Math.round((green / total) * 100) >= 51
  }).length
}

interface GameState {
  /** The difficulty in force. */
  difficulty: DifficultyKey
  /** The Committee of Five's money. */
  funds: number
  /** The date on the calendar. */
  currentDate: string
  /** While the buggy rides, the date the HUD shows as it creeps forward; null otherwise. */
  rideDate: string | null
  setRideDate: (date: string | null) => void
  /** 'playing' until the colonies win or fail. */
  gameStatus: 'playing' | 'victory' | 'failed'
  /** Why the run failed: out of money, or the colonies did not unite by July 2. */
  failureReason: 'funds' | 'colonies' | null
  /** The Hall of Fame. */
  ledger: LedgerEntry[]
  /** The volume settings for music and sound effects. */
  audio: AudioSettings

  setDifficulty: (key: DifficultyKey) => void
  /** Start the game over: the same difficulty, a full purse and the first day of June. */
  restart: () => void
  /** Spend money on committee work. Returns false when the purse is short. */
  spendFunds: (amount: number) => boolean
  /** Move the calendar on by a number of days. */
  advanceDays: (days: number) => void
  /** Record a victory in the Hall of Fame. */
  recordVictory: (name: string) => boolean
  /** The difficulty the player may carry on to, when there is one and time is left. */
  nextDifficulty: () => DifficultyKey | null
  /** Move up to the next difficulty, keeping the colonies, the purse and the days left. */
  advanceDifficulty: () => void
  /** How many colonies are green right now. */
  greenCount: () => number
  /** Win the game when the colonies have reached the number this difficulty needs. */
  checkVictory: () => void
  /** Decide whether the game is won or lost, following the text game's rule. */
  checkEndConditions: () => void
  /** Reload the Hall of Fame from storage. */
  refreshLedger: () => void
  /** Set the music volume (0 to 1). */
  setMusicVolume: (value: number) => void
  /** Set the sound effect volume (0 to 1). */
  setSfxVolume: (value: number) => void
  /** Turn the music on or off, keeping the slider's value. */
  setMusicOn: (value: boolean) => void
  /** Turn the sound effects on or off, keeping the slider's value. */
  setSfxOn: (value: boolean) => void
  /** Choose the voice that reads passages aloud; blank means the best one available. */
  setVoice: (name: string) => void
}

export const useGameState = create<GameState>((set, get) => ({
  // The difficulty is part of the game, not a preference: a restart starts over at Easy.
  difficulty: 'easy',
  funds: STARTING_FUNDS,
  currentDate: START_DATE,
  rideDate: null,
  setRideDate: (date) => set({ rideDate: date }),
  gameStatus: 'playing',
  failureReason: null,
  ledger: [],
  audio: readAudio(),

  setDifficulty: (key) => set({ difficulty: key }),

  restart: () => {
    useGameStore.getState().setAllColonyStats(STARTING_COLONY_STATS)
    set({ funds: STARTING_FUNDS, currentDate: START_DATE, rideDate: null, gameStatus: 'playing', failureReason: null })
  },

  spendFunds: (amount) => {
    if (amount > get().funds) return false
    set({ funds: get().funds - amount })
    return true
  },

  advanceDays: (days) => {
    const date = new Date(get().currentDate)
    if (Number.isNaN(date.getTime())) return
    const next = new Date(date)
    next.setDate(next.getDate() + days)
    set({ currentDate: next.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) })
    // Time running out can lose the game, so the end is looked at whenever the date moves.
    get().checkEndConditions()
  },

  nextDifficulty: () => {
    const index = DIFFICULTY_ORDER.indexOf(get().difficulty)
    if (index < 0) return null
    const green = get().greenCount()
    // The next level is the first one above this that still asks for more green colonies than
    // the player already has, so a level they have already satisfied is never offered.
    for (let i = index + 1; i < DIFFICULTY_ORDER.length; i++) {
      const key = DIFFICULTY_ORDER[i]
      if (DIFFICULTIES[key].requiredGreenColonies > green) return key
    }
    return null
  },

  greenCount: () => greenColonyCount(useGameStore.getState().colonyStats),

  checkVictory: () => {
    get().checkEndConditions()
  },

  // The text game ends the run in three ways: the colonies vote it through, the Committee
  // runs out of money, or July 2 arrives without enough colonies green.
  checkEndConditions: () => {
    const s = get()
    if (s.gameStatus !== 'playing') return
    const needed = DIFFICULTIES[s.difficulty].requiredGreenColonies
    if (s.greenCount() >= needed) {
      set({ gameStatus: 'victory', failureReason: null })
      return
    }
    const today = new Date(s.currentDate)
    const deadline = new Date(DEADLINE_DATE)
    if (isNaN(today.getTime()) || isNaN(deadline.getTime())) return
    // Out of money: the Committee of Five can no longer do anything to win the votes.
    const broke = s.funds < MEET_COST_PER_DAY && today.getTime() <= new Date('July 1, 1776').getTime()
    if (broke) {
      set({ gameStatus: 'failed', failureReason: 'funds' })
      return
    }
    // July 2 has come and the colonies have not united.
    if (today.getTime() >= deadline.getTime()) {
      set({ gameStatus: 'failed', failureReason: 'colonies' })
    }
  },

  advanceDifficulty: () => {
    const next = get().nextDifficulty()
    if (!next) return
    // The run carries on: the same colonies, the same purse and the same days left, at the
    // harder setting. This attempt is not recorded in the Hall of Fame.
    set({ difficulty: next, gameStatus: 'playing' })
  },

  recordVictory: (name) => {
    const clean = String(name ?? '').replace(/\s+/g, ' ').trim()
    if (clean.length < 2 || clean.length > 24) return false
    const stats = useGameStore.getState().colonyStats
    const difficulty = DIFFICULTIES[get().difficulty]
    const entry: LedgerEntry = {
      name: clean,
      date: get().currentDate,
      greenColonies: greenColonyCount(stats),
      difficultyLabel: difficulty.label,
      difficultyTier: difficulty.tier,
      remainingSubsidies: Object.values(stats).reduce((sum, c) => sum + (c.subsidy || 0), 0),
      personalFunds: get().funds,
      recordedAt: new Date().toISOString(),
    }
    const ledger = [...readLedger(), entry]
    writeLedger(ledger)
    set({ ledger, gameStatus: 'victory' })
    return true
  },

  refreshLedger: () => set({ ledger: readLedger() }),

  setMusicVolume: (value) => {
    const audio = { ...get().audio, music: Math.min(1, Math.max(0, value)) }
    writeAudio(audio)
    set({ audio })
  },

  setSfxVolume: (value) => {
    const audio = { ...get().audio, sfx: Math.min(1, Math.max(0, value)) }
    writeAudio(audio)
    set({ audio })
  },

  setMusicOn: (value) => {
    const audio = { ...get().audio, musicOn: value }
    writeAudio(audio)
    set({ audio })
  },

  setSfxOn: (value) => {
    const audio = { ...get().audio, sfxOn: value }
    writeAudio(audio)
    set({ audio })
  },

  setVoice: (name) => {
    const audio = { ...get().audio, voice: name }
    writeAudio(audio)
    set({ audio })
  },
}))
// In development the state can be reached from the browser's console, which is how the
// end-of-the-game windows are checked without playing a whole month to reach them.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as unknown as { __gameState?: typeof useGameState }).__gameState = useGameState
}

