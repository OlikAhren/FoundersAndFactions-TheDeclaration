// The colonies and their delegates: a port of the text game's rules (legacy/text-game GameStore)
// onto the 3D game's existing state. No UI lives here.
//
// What is owned here: the delegates and their support, the colony list (layout, delegate ids),
// the selection state and the three actions (public debate, correspondence, private meeting).
// What is NOT duplicated:
//   * the purse, the calendar and the game status      -> useGameState (gameState.ts)
//   * the per-colony support fraction, postal subsidy
//     and postal riders shown on the map flags          -> useGameStore.colonyStats (gameStore.ts),
//     always written through setColonyStats.
import { create } from 'zustand'
import { useGameState, DEADLINE_DATE, MEET_COST_PER_DAY } from './gameState'
import { useGameStore } from './gameStore'
import delegatesData from './legacy/delegates.json'
import debateAnglesData from './legacy/debateAngles.json'
import delegateBespokeApproaches from './legacy/delegateBespokeApproaches.json'
import delegateApproachOptions from './legacy/delegateApproachOptions.json'
import delegateApproaches from './legacy/delegateApproaches.json'

// ---- Types ------------------------------------------------------------------------------

export interface Delegate {
  id: string
  name: string
  colony: string
  supportLevel: number
  /** Personality type. */
  profile: string
  /** Historical notes. */
  overview: string
  committeeOfFive?: boolean
  continentalCongressPresident?: boolean
}

export interface Colony {
  id: string
  name: string
  /** Average support of the colony's delegates (0-100), as the text game computes it. */
  supportLevel: number
  delegateIds: string[]
  /** Normalised map coordinates and relative size from the text game's layout. */
  x: number
  y: number
  size: number
  /** Live copies of the numbers kept in gameStore.colonyStats. */
  postalRiders: number
  postalSubsidies: number
}

export interface TravelEvent {
  id: string
  type: 'badWeather' | 'spies' | 'britishAdvance' | 'optimalRoute'
  title: string
  description: string
  /** Days added/delayed. */
  impactOnTravel?: number
  /** Additional cost in dollars. */
  costImpact?: number
}

export interface ActionResult {
  success: boolean
  cost: number
  daysTravel: number
  message?: string
  eventMessage?: string | null
  supportChange?: number
  /** The delegate's support before the action, and after it. */
  supportBefore?: number
  supportAfter?: number
}

/** How a public debate went: the colony's delegates moved towards independence, stood still, or turned away. */
export type DebateOutcome = 'good' | 'neutral' | 'bad'

export interface DebateResult {
  colonyName: string
  /** Whether the debate was received well, indifferently, or badly. */
  outcome: DebateOutcome
  eventMessage: string | null
  angleText: string
  angleExplanation: string
  angleOdds: string
  cost: number
  daysTravel: number
  delegateResults: { name: string; change: number; oldSupport: number; newSupport: number }[]
  excludedProtectedMembers?: string[]
}

// ---- Approach bands (same numbers as the text game) -------------------------------------

export type ApproachChoice = 'neutral' | 'good' | 'bad' | 'bespoke'
export type ApproachBand = 'neutral' | 'good' | 'bad' | 'legend'
export const APPROACH_BANDS = {
  mail: { neutral: [-1, 5], good: [-1, 10], bad: [-10, 1], legend: [-10, 15] },
  meeting: { neutral: [-5, 20], good: [-5, 25], bad: [-25, 5], legend: [-15, 30] },
} as const

const bespokeTable = delegateBespokeApproaches as unknown as Record<string, { text?: string; explanation?: string; band?: string }>

/** An explicit approach: the wording shown plus the exact roll range it maps to. */
export interface ApproachSpec {
  text: string
  band: ApproachBand
  min: number
  max: number
}

export const rollSupportRange = (min: number, max: number): number => {
  const lo = Math.min(min, max)
  const hi = Math.max(min, max)
  return lo + Math.floor(Math.random() * (hi - lo + 1))
}

export const resolveApproachBand = (delegateId: string, approach?: unknown): ApproachBand => {
  if (approach === 'good') return 'good'
  if (approach === 'bad') return 'bad'
  if (approach === 'bespoke' && bespokeTable[delegateId]?.band === 'legend') return 'legend'
  return 'neutral'
}

export const rollSupportChange = (kind: 'mail' | 'meeting', band: ApproachBand = 'neutral'): number => {
  const bands = APPROACH_BANDS[kind]
  const [min, max] = bands[band] ?? bands.neutral
  return min + Math.floor(Math.random() * (max - min + 1))
}

/**
 * The approach options offered for a delegate, in natural (unshuffled) order, exactly as the text
 * game's delegate panel builds them: the per-delegate table first, else the profile fallback.
 * The UI decides any display order.
 */
export const getApproachOptions = (delegate: Pick<Delegate, 'id' | 'name' | 'colony' | 'profile'>, kind: 'mail' | 'meet'): ApproachSpec[] => {
  const perDelegate = (delegateApproachOptions as unknown as Record<string, { mail?: ApproachSpec[]; meet?: ApproachSpec[] } | undefined>)[delegate.id]
  const fromFile = perDelegate?.[kind]
  if (fromFile && fromFile.length > 0) return fromFile
  const table = delegateApproaches as unknown as Record<string, { good: { text: string }; bad: { text: string } } | undefined>
  const info = table[delegate.profile]
  const bespoke = bespokeTable[delegate.id]
  const bands = APPROACH_BANDS[kind === 'mail' ? 'mail' : 'meeting']
  const opts: ApproachSpec[] = [
    { text: `Appeal to ${delegate.name}'s ${delegate.colony} values.`, band: 'neutral', min: bands.neutral[0], max: bands.neutral[1] },
  ]
  if (info) {
    opts.push({ text: info.good.text, band: 'good', min: bands.good[0], max: bands.good[1] })
    opts.push({ text: info.bad.text, band: 'bad', min: bands.bad[0], max: bands.bad[1] })
  }
  if (bespoke?.text) opts.push({ text: bespoke.text, band: 'legend', min: bands.legend[0], max: bands.legend[1] })
  return opts
}

/** Committee of Five members and the Continental Congress President. */
export const isProtectedDelegate = (d: { committeeOfFive?: boolean; continentalCongressPresident?: boolean }) =>
  !!(d.committeeOfFive || d.continentalCongressPresident)

// ---- Data -------------------------------------------------------------------------------

const initialDelegates = (): Delegate[] =>
  delegatesData.delegates.map((d) => ({
    id: d.id,
    name: d.name,
    colony: d.colony,
    supportLevel: d.supportLevel,
    profile: d.profile,
    overview: d.overview,
    committeeOfFive: d.committeeOfFive || false,
    continentalCongressPresident: (d as { continentalCongressPresident?: boolean }).continentalCongressPresident || false,
  }))

const COLONY_LAYOUT: Record<string, { x: number; y: number; size: number }> = {
  Georgia: { x: 0.85, y: 0.9, size: 0.8 },
  'South Carolina': { x: 0.82, y: 0.75, size: 0.85 },
  'North Carolina': { x: 0.8, y: 0.62, size: 0.9 },
  Virginia: { x: 0.78, y: 0.52, size: 1.0 },
  Maryland: { x: 0.75, y: 0.45, size: 0.85 },
  Delaware: { x: 0.74, y: 0.42, size: 0.7 },
  Pennsylvania: { x: 0.68, y: 0.45, size: 0.95 },
  'New Jersey': { x: 0.7, y: 0.38, size: 0.8 },
  'New York': { x: 0.65, y: 0.32, size: 0.9 },
  Connecticut: { x: 0.6, y: 0.28, size: 0.8 },
  'Rhode Island': { x: 0.63, y: 0.26, size: 0.65 },
  Massachusetts: { x: 0.62, y: 0.22, size: 0.85 },
  'New Hampshire': { x: 0.58, y: 0.15, size: 0.8 },
}

const INITIAL_RIDERS: Record<string, number> = {
  Virginia: 6, Pennsylvania: 4, Massachusetts: 4, Maryland: 4, 'North Carolina': 4,
  Connecticut: 3, 'New York': 3, 'South Carolina': 2, 'New Jersey': 2, 'New Hampshire': 2,
  'Rhode Island': 0, Georgia: 2, Delaware: 0,
}

const INITIAL_SUBSIDIES: Record<string, number> = {
  Virginia: 25, Maryland: 25, 'North Carolina': 25, 'South Carolina': 20, Georgia: 25,
  Pennsylvania: 20, 'New York': 20, 'New Jersey': 20, Delaware: 20,
  Massachusetts: 15, Connecticut: 15, 'Rhode Island': 15, 'New Hampshire': 15,
}

const averageSupport = (ds: Delegate[]): number =>
  ds.length > 0 ? Math.round(ds.reduce((sum, d) => sum + d.supportLevel, 0) / ds.length) : 70

const createColonies = (delegates: Delegate[]): Colony[] =>
  Object.entries(COLONY_LAYOUT).map(([name, c], index) => {
    const cd = delegates.filter((d) => d.colony === name)
    return {
      id: `colony_${index}`,
      name,
      supportLevel: averageSupport(cd),
      delegateIds: cd.map((d) => d.id),
      x: c.x,
      y: c.y,
      size: c.size,
      postalRiders: INITIAL_RIDERS[name] || 0,
      postalSubsidies: INITIAL_SUBSIDIES[name] || 10,
    }
  })

export const DEFAULT_COLONY_NAME = 'Pennsylvania'
/** A delegate at this support level counts as a supporter (green) for the map flags. */
export const FULL_SUPPORT = 100
/** A colony is green when at least this percentage of its delegates are supporters. */
export const GREEN_COLONY_PERCENT = 51

export const DEBATE_EXTRA_DAYS = 2
export const DEBATE_COST_PER_DELEGATE = 10
export const DEBATE_GOOD_LUCK_TAVERN = 'Local Tavern provides Free Food'
export const DEBATE_GOOD_LUCK_FASTER = 'Event prepared faster than expected'
export const DEBATE_BAD_LUCK_LONGER = 'Political Debate longer than expected.'
export const DEBATE_BAD_LUCK_WEATHER = 'Bad weather delays the debate'
export const FAILURE_DEADLINE_LABEL = 'July 2, 1776'

const MAIL_BAD_LUCK_EVENTS = [
  "Postal Rider's horse throws a shoe. Found a blacksmith.",
  "Heavy rain slows the Postal Rider's travel.",
  'Postal Rider spotted a British Patrol. Required detour.',
  "Postal Rider's horse becomes ill and needs rest.",
  'Food Spoilage. Postal Rider must restock supplies.',
  'Local gives Postal Rider incorrect directions.',
  "Postal Rider's saddle breaks and you must repair.",
  "The Postal Rider's river ferry is out of service.",
  "A thief steals some of the Postal Rider's supplies.",
  "Printing Press Delayed. Documents aren't prepared for Postal Rider.",
  'Postal Rider exhausted from Traveling.',
]
const MAIL_GOOD_LUCK_EVENTS = [
  'A Patriot offers the Postal Rider a fresh horse.',
  'Beautiful weather makes traveling easy for the Postal Rider.',
  'A local shows the Postal Rider a shortcut.',
  'A Patriot offers the Postal Rider Free Lodging.',
  'A friendly ferry captain gives the Postal Rider a free ride across the river.',
  'A group of Patriot militia members escorts the Postal Rider safely along the road.',
]
const MEETING_BAD_LUCK_EVENTS = [
  'Misplaced Documents. Return to find them.',
  'Delegate Is Unavailable. Return the next day.',
  'Political debate takes longer than expected',
  'You feel ill. Return the following day.',
]
const MEETING_GOOD_LUCK_EVENTS = [
  'A Patriot offers you Free Lodging.',
  'A merchant donates money to support the Patriot cause.',
  'The local inn provides you and the delegate with free meals.',
]

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)]

const notPlayingResult = (): ActionResult => {
  const status = useGameState.getState().gameStatus
  return {
    success: false,
    cost: 0,
    daysTravel: 0,
    message:
      status === 'victory'
        ? 'Victory! The colonies have declared independence — restart the game to play again.'
        : 'The colonies failed to unite by July 2 — restart the game to play again.',
  }
}

// ---- Bridge to gameStore ----------------------------------------------------------------

/** Support fraction [supporters, total] for the map flag of one colony. */
export const colonySupportFraction = (delegates: Delegate[], colonyName: string): [number, number] => {
  const cd = delegates.filter((d) => d.colony === colonyName)
  return [cd.filter((d) => d.supportLevel >= FULL_SUPPORT).length, cd.length]
}

/** The colony's status as the text game's map colours it. */
export const colonyVotingStatus = (delegates: Delegate[], colonyName: string) => {
  const [hundred, total] = colonySupportFraction(delegates, colonyName)
  const percentage = total === 0 ? 0 : Math.round((hundred / total) * 100)
  const status: 'red' | 'orange' | 'green' = percentage >= GREEN_COLONY_PERCENT ? 'green' : percentage >= 25 ? 'orange' : 'red'
  return { percentage, status, hundredPercentDelegates: hundred, totalDelegates: total }
}

interface ColonyState {
  delegates: Delegate[]
  colonies: Colony[]
  currentColony: string
  selectedColonyId: string | null
  selectedDelegateId: string | null
  /** Increments on every colony click, even a repeat click on the same colony. */
  colonySelectionCount: number
  travelEvents: TravelEvent[]
  /** Set when a travel event of type 'britishAdvance' fires, so the 3D scene can show it. */
  britishAdvance: TravelEvent | null
  /** The most recent travel event triggered. */
  lastTravelEvent: TravelEvent | null
  debateResult: DebateResult | null

  selectColony: (colonyId: string) => void
  /** Close the delegate window (a click on the map). */
  closePanel: () => void
  selectColonyByName: (colonyName: string) => void
  setSelectedDelegateId: (delegateId: string | null) => void
  dismissDebateResult: () => void
  resetColonies: () => void
  setTravelEvents: (events: TravelEvent[]) => void
  clearBritishAdvance: () => void

  getDelegateForColony: (colonyName: string) => Delegate[]
  getTravelTime: (fromColony: string, toColony: string) => number
  getDaysUntilDeadline: () => number
  advanceDateByDays: (days: number) => void
  triggerRandomTravelEvent: () => TravelEvent | null
  getColonySupportPercent: (colonyName: string) => number
  getGreenColonyCount: () => number

  organizePublicDebate: (targetColonyName: string, angleIndex: number) => ActionResult
  sendCorrespondence: (delegateId: string, targetColony: string, approach?: ApproachChoice | ApproachSpec) => ActionResult
  meetPrivately: (delegateId: string, approach?: ApproachChoice | ApproachSpec) => ActionResult
}

const startDelegates = initialDelegates()

/**
 * The 3D scene listens for actions so it can play out the ride: a postal rider carrying a
 * letter, the Committee's carriage setting out for a debate or a private meeting, and the
 * British column that intercepts a rider.
 */
export interface ColonyActionInfo {
  kind: 'debate' | 'mail' | 'meet'
  fromColony: string
  toColony: string
  days: number
  eventMessage: string | null
  delegateId?: string
}
type ActionListener = (info: ColonyActionInfo) => void
let actionListener: ActionListener | null = null

/** Register the scene's listener; it returns an unsubscribe function. */
export function onColonyAction(fn: ActionListener): () => void {
  actionListener = fn
  return () => { if (actionListener === fn) actionListener = null }
}

/** Tell the scene what an action did. */
function announce(info: ColonyActionInfo): void {
  try { actionListener?.(info) } catch { /* the scene is optional */ }
}

export const useColonyStore = create<ColonyState>((set, get) => {
  /** Push the delegates' support and the live postal numbers into gameStore and the colony list. */
  const syncStats = (delegates: Delegate[]) => {
    const gs = useGameStore.getState()
    for (const name of Object.keys(COLONY_LAYOUT)) {
      const [green, total] = colonySupportFraction(delegates, name)
      const cur = gs.colonyStats[name]
      if (cur && (cur.support[0] !== green || cur.support[1] !== total)) {
        gs.setColonyStats(name, { support: [green, total] })
      }
    }
    const stats = useGameStore.getState().colonyStats
    set((s) => ({
      colonies: s.colonies.map((c) => {
        const cd = delegates.filter((d) => d.colony === c.name)
        return {
          ...c,
          supportLevel: averageSupport(cd),
          postalRiders: stats[c.name]?.riders ?? c.postalRiders,
          postalSubsidies: stats[c.name]?.subsidy ?? c.postalSubsidies,
        }
      }),
    }))
  }

  const moveTo = (colonyName: string) => {
    set({ currentColony: colonyName })
    useGameStore.getState().setCurrentColony(colonyName)
  }

  return {
    delegates: startDelegates,
    colonies: createColonies(startDelegates),
    currentColony: DEFAULT_COLONY_NAME,
    selectedColonyId: createColonies(startDelegates).find((c) => c.name === DEFAULT_COLONY_NAME)?.id ?? null,
    selectedDelegateId: null,
    colonySelectionCount: 0,
    travelEvents: [],
    britishAdvance: null,
    lastTravelEvent: null,
    debateResult: null,

    selectColony: (colonyId) =>
      set((s) => ({ selectedColonyId: colonyId, colonySelectionCount: s.colonySelectionCount + 1 })),

    closePanel: () =>
      set((s) => ({ selectedColonyId: null, selectedDelegateId: null, colonySelectionCount: s.colonySelectionCount + 1 })),

    selectColonyByName: (colonyName) => {
      const c = get().colonies.find((x) => x.name === colonyName)
      if (c) get().selectColony(c.id)
    },

    setSelectedDelegateId: (delegateId) => set({ selectedDelegateId: delegateId }),

    dismissDebateResult: () => set({ debateResult: null }),

    resetColonies: () => {
      const delegates = initialDelegates()
      const colonies = createColonies(delegates)
      set({
        delegates,
        colonies,
        currentColony: DEFAULT_COLONY_NAME,
        selectedColonyId: colonies.find((c) => c.name === DEFAULT_COLONY_NAME)?.id ?? null,
        selectedDelegateId: null,
        colonySelectionCount: 0,
        travelEvents: [],
        britishAdvance: null,
        lastTravelEvent: null,
        debateResult: null,
      })
      useGameStore.getState().setCurrentColony(DEFAULT_COLONY_NAME)
      syncStats(delegates)
    },

    setTravelEvents: (events) => set({ travelEvents: events }),

    clearBritishAdvance: () => set({ britishAdvance: null }),

    getDelegateForColony: (colonyName) => get().delegates.filter((d) => d.colony === colonyName),

    getTravelTime: (fromColony, toColony) => {
      const map: { [key: string]: { [key: string]: number } } = delegatesData.travelTimes
      return map[fromColony]?.[toColony] || 7 // default 7 days if colony not found
    },

    getDaysUntilDeadline: () => {
      const now = new Date(useGameState.getState().currentDate)
      const deadline = new Date(DEADLINE_DATE)
      if (isNaN(now.getTime()) || isNaN(deadline.getTime())) return 0
      return Math.floor((deadline.getTime() - now.getTime()) / 86400000)
    },

    advanceDateByDays: (days) => {
      useGameState.getState().advanceDays(days)
    },

    // The text game keeps an (empty) list of travel events and delays the calendar by the impact
    // of a random one. Same here; a British advance is also recorded for the 3D scene.
    triggerRandomTravelEvent: () => {
      const { travelEvents } = get()
      const ev = travelEvents[Math.floor(Math.random() * travelEvents.length)]
      if (!ev) return null
      if (ev.impactOnTravel) useGameState.getState().advanceDays(ev.impactOnTravel)
      set({ lastTravelEvent: ev, britishAdvance: ev.type === 'britishAdvance' ? ev : get().britishAdvance })
      return ev
    },

    getColonySupportPercent: (colonyName) => averageSupport(get().delegates.filter((d) => d.colony === colonyName)),

    getGreenColonyCount: () => {
      const { delegates, colonies } = get()
      return colonies.filter((c) => {
        const v = colonyVotingStatus(delegates, c.name)
        return v.totalDelegates > 0 && v.percentage >= GREEN_COLONY_PERCENT
      }).length
    },

    sendCorrespondence: (delegateId, targetColony, approach) => {
      if (useGameState.getState().gameStatus !== 'playing') return notPlayingResult()
      const { delegates, currentColony } = get()
      const delegate = delegates.find((d) => d.id === delegateId)
      if (!delegate) return { success: false, cost: 0, daysTravel: 0 }
      if (isProtectedDelegate(delegate)) {
        return { success: false, cost: 0, daysTravel: 0, message: delegate.continentalCongressPresident ? 'The Continental Congress President cannot be contacted by correspondence.' : 'Committee of Five members cannot be contacted by correspondence.' }
      }
      if (delegate.supportLevel >= 100) {
        return { success: false, cost: 0, daysTravel: 0, message: `${delegate.name} already fully supports independence — no further contact is needed.` }
      }

      const stats = useGameStore.getState().colonyStats
      const here = stats[currentColony]
      if (!here || here.riders <= 0) {
        return { success: false, cost: 0, daysTravel: 0, message: 'No postal riders available in your current location!' }
      }

      const travelDays = get().getTravelTime(currentColony, targetColony)
      const daysRemaining = get().getDaysUntilDeadline()
      if (travelDays > daysRemaining) {
        return { success: false, cost: 0, daysTravel: 0, message: `The letter cannot arrive before ${FAILURE_DEADLINE_LABEL} — the ride takes ${travelDays} day(s) but only ${daysRemaining} day(s) remain.` }
      }
      let finalTravelDays = travelDays
      let eventMessage: string | null = null
      const originalDays = travelDays
      let costChange = 0
      // On a one-day ride there is no day to save, so good luck comes as a postage refund.
      let refund = 0

      // 25% bad luck, 25% good luck, 50% neither. Every letter rolls, including a
      // one-day ride: on a short ride the luck is felt in the cost, not the time.
      {
        const eventRoll = Math.random()
        if (eventRoll < 0.25) {
          const selectedEvent = pick(MAIL_BAD_LUCK_EVENTS)
          finalTravelDays += 1
          costChange = 1
          eventMessage = `\u26A0\uFE0F Bad Luck: ${selectedEvent}\n⚠️ +1 day travel time (+$${costChange} in costs)`
        } else if (eventRoll < 0.5) {
          const selectedEvent = pick(MAIL_GOOD_LUCK_EVENTS)
          const savedDays = Math.min(1, originalDays - 1)
          finalTravelDays = Math.max(1, travelDays - 1)
          costChange = -(savedDays * 1)
          const saved = savedDays > 0
            ? `${savedDays} day travel time saved (-$${Math.abs(costChange)} in costs)`
            : 'the letter arrives on time, saving $1 in postage'
          if (savedDays === 0) refund = 1
          eventMessage = `\u2705 Good Luck: ${selectedEvent}\n\u2705 ${saved}`
        }
      }

      const finalCost = finalTravelDays * 1 - refund // $1 per day of travel

      const supportChange =
        approach && typeof approach === 'object'
          ? rollSupportRange(approach.min, approach.max)
          : rollSupportChange('mail', resolveApproachBand(delegateId, approach as ApproachChoice | undefined))
      const updatedDelegates = delegates.map((d) =>
        d.id === delegateId ? { ...d, supportLevel: Math.min(100, Math.max(1, d.supportLevel + supportChange)) } : d,
      )

      const target = stats[targetColony]
      if (!target || target.subsidy < finalCost) {
        return { success: false, cost: 0, daysTravel: 0, message: `Insufficient postal subsidies in ${targetColony}!` }
      }
      if (!(currentColony in COLONY_LAYOUT) || !(targetColony in COLONY_LAYOUT)) {
        return { success: false, cost: 0, daysTravel: 0, message: 'Invalid colony selection!' }
      }

      // The rider leaves the current colony, arrives at the target, and the target's subsidy pays.
      const gs = useGameStore.getState()
      gs.setColonyStats(currentColony, { riders: here.riders - 1 })
      const targetNow = useGameStore.getState().colonyStats[targetColony]
      gs.setColonyStats(targetColony, {
        riders: targetNow.riders + 1,
        subsidy: Math.max(0, targetNow.subsidy - finalCost),
      })

      set({ delegates: updatedDelegates, selectedDelegateId: null })
      syncStats(updatedDelegates)

      announce({ kind: 'mail', fromColony: currentColony, toColony: targetColony, days: finalTravelDays, eventMessage, delegateId })
      useGameState.getState().checkVictory()
      return {
        success: true,
        cost: finalCost,
        daysTravel: finalTravelDays,
        eventMessage,
        supportChange,
        supportBefore: delegate.supportLevel,
        supportAfter: updatedDelegates.find((d) => d.id === delegateId)?.supportLevel ?? delegate.supportLevel,
      }
    },

    meetPrivately: (delegateId, approach) => {
      if (useGameState.getState().gameStatus !== 'playing') return notPlayingResult()
      const { delegates, currentColony } = get()
      const delegate = delegates.find((d) => d.id === delegateId)
      if (!delegate) return { success: false, cost: 0, daysTravel: 0 }
      if (isProtectedDelegate(delegate)) {
        return { success: false, cost: 0, daysTravel: 0, message: delegate.continentalCongressPresident ? 'The Continental Congress President cannot be met in private.' : 'Committee of Five members cannot be met in private.' }
      }
      if (delegate.supportLevel >= 100) {
        return { success: false, cost: 0, daysTravel: 0, message: `${delegate.name} already fully supports independence — no further contact is needed.` }
      }

      const travelDays = get().getTravelTime(currentColony, delegate.colony)
      const daysRemaining = get().getDaysUntilDeadline()
      if (travelDays > daysRemaining) {
        return { success: false, cost: 0, daysTravel: 0, message: `The meeting cannot take place before ${FAILURE_DEADLINE_LABEL} — the ride takes ${travelDays} day(s) but only ${daysRemaining} day(s) remain.` }
      }
      let finalTravelDays = travelDays
      let eventMessage: string | null = null
      const originalDays = travelDays
      let costChange = 0

      const eventRoll = Math.random()
      if (eventRoll < 0.25) {
        const selectedEvent = pick(MEETING_BAD_LUCK_EVENTS)
        finalTravelDays += 1
        costChange = MEET_COST_PER_DAY
        eventMessage = `\u26A0\uFE0F Bad Luck: ${selectedEvent}\n⚠️ +1 day travel time (+$${costChange} in costs)`
      } else if (eventRoll < 0.5) {
        const selectedEvent = pick(MEETING_GOOD_LUCK_EVENTS)
        const savedDays = Math.min(1, originalDays - 1)
        finalTravelDays = Math.max(1, travelDays - 1)
        costChange = -(savedDays * MEET_COST_PER_DAY)
        eventMessage = `\u2705 Good Luck: ${selectedEvent}\n✅ ${savedDays} day travel time saved (-$${Math.abs(costChange)} in costs)`
      }

      const finalCost = finalTravelDays * MEET_COST_PER_DAY // the household's cost per day on the road

      if (useGameState.getState().funds < finalCost) {
        return { success: false, cost: 0, daysTravel: 0, message: 'Insufficient personal funds!' }
      }

      const supportChange =
        approach && typeof approach === 'object'
          ? rollSupportRange(approach.min, approach.max)
          : rollSupportChange('meeting', resolveApproachBand(delegateId, approach as ApproachChoice | undefined))
      const newSupportLevel = Math.min(100, Math.max(1, delegate.supportLevel + supportChange))

      useGameState.getState().spendFunds(finalCost)
      const updatedDelegates = delegates.map((d) => (d.id === delegateId ? { ...d, supportLevel: newSupportLevel } : d))
      set({ delegates: updatedDelegates, selectedDelegateId: null })
      moveTo(delegate.colony)
      useGameState.getState().advanceDays(finalTravelDays)
      syncStats(updatedDelegates)

      announce({ kind: 'meet', fromColony: currentColony, toColony: delegate.colony, days: finalTravelDays, eventMessage, delegateId })
      useGameState.getState().checkVictory()
      return {
        success: true,
        cost: finalCost,
        daysTravel: finalTravelDays,
        eventMessage,
        supportChange,
        supportBefore: delegate.supportLevel,
        supportAfter: updatedDelegates.find((d) => d.id === delegateId)?.supportLevel ?? delegate.supportLevel,
      }
    },

    organizePublicDebate: (targetColonyName, angleIndex) => {
      if (useGameState.getState().gameStatus !== 'playing') return notPlayingResult()
      const { delegates, currentColony } = get()
      const targetDelegates = delegates.filter((d) => d.colony === targetColonyName)
      if (targetDelegates.length === 0) {
        return { success: false, cost: 0, daysTravel: 0, message: 'There are no delegates in that state to debate.' }
      }
      const count = targetDelegates.length
      const rideDays = get().getTravelTime(currentColony, targetColonyName)
      const baseDays = rideDays + DEBATE_EXTRA_DAYS
      const daysRemaining = get().getDaysUntilDeadline()
      if (baseDays > daysRemaining) {
        return { success: false, cost: 0, daysTravel: 0, message: `The debate cannot be completed before ${FAILURE_DEADLINE_LABEL} — it takes ${baseDays} day(s) but only ${daysRemaining} day(s) remain.` }
      }
      const baseCost = count * DEBATE_COST_PER_DELEGATE
      let finalDays = baseDays
      let finalCost = baseCost
      let eventMessage: string | null = null
      const roll = Math.random()
      if (roll < 0.25) {
        if (Math.random() < 0.5) {
          finalCost = 0
          eventMessage = `\u2705 Good Luck: ${DEBATE_GOOD_LUCK_TAVERN}\n\u2705 The $${baseCost} cost is refunded`
        } else {
          finalDays = baseDays - 1
          eventMessage = `\u2705 Good Luck: ${DEBATE_GOOD_LUCK_FASTER}\n\u2705 1 day saved`
        }
      } else if (roll < 0.5) {
        const text = Math.random() < 0.5 ? DEBATE_BAD_LUCK_LONGER : DEBATE_BAD_LUCK_WEATHER
        finalDays = baseDays + 1
        finalCost = baseCost + count * DEBATE_COST_PER_DELEGATE
        eventMessage = `\u26A0\uFE0F Bad Luck: ${text}\n\u26A0\uFE0F +1 day and +$${count * DEBATE_COST_PER_DELEGATE} in costs`
      }
      if (useGameState.getState().funds < finalCost) {
        return { success: false, cost: 0, daysTravel: 0, message: 'Insufficient personal funds!' }
      }
      const angleList = (debateAnglesData as Record<string, { text: string; min: number; max: number; explanation: string }[]>)[targetColonyName]
      const angle = angleList && Number.isInteger(angleIndex) && angleIndex >= 0 && angleIndex < angleList.length ? angleList[angleIndex] : null
      const rollMin = angle ? angle.min : -5
      const rollMax = angle ? angle.max : 20
      const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`)
      const changes = new Map<string, { change: number; oldSupport: number; newSupport: number }>()
      const rollDelegates = targetDelegates.filter((d) => !isProtectedDelegate(d))
      const excludedProtectedMembers = targetDelegates.filter((d) => isProtectedDelegate(d)).map((d) => d.name)
      rollDelegates.forEach((d) => {
        const r = rollMin + Math.floor(Math.random() * (rollMax - rollMin + 1))
        const newSupport = Math.min(100, Math.max(1, d.supportLevel + r))
        changes.set(d.id, { change: newSupport - d.supportLevel, oldSupport: d.supportLevel, newSupport })
      })

      // How the debate went: the net change across the colony's delegates. The good
      // outcome is a net gain in support, the bad one a net loss, and anything that
      // cancels out is the middle of the ground.
      const totalChange = rollDelegates.reduce((sum, d) => sum + changes.get(d.id)!.change, 0)
      const outcome: DebateOutcome = totalChange > 0 ? 'good' : totalChange < 0 ? 'bad' : 'neutral'

      useGameState.getState().spendFunds(finalCost)
      const updatedDelegates = delegates.map((d) => {
        const c = changes.get(d.id)
        return c ? { ...d, supportLevel: c.newSupport } : d
      })
      set({
        delegates: updatedDelegates,
        selectedDelegateId: null,
        debateResult: {
          colonyName: targetColonyName,
          outcome,
          eventMessage,
          angleText: angle ? angle.text : '',
          angleExplanation: angle ? angle.explanation : '',
          angleOdds: `${fmt(rollMin)} to ${fmt(rollMax)}`,
          cost: finalCost,
          daysTravel: finalDays,
          delegateResults: rollDelegates.map((d) => ({
            name: d.name,
            change: changes.get(d.id)!.change,
            oldSupport: changes.get(d.id)!.oldSupport,
            newSupport: changes.get(d.id)!.newSupport,
          })),
          excludedProtectedMembers,
        },
      })
      moveTo(targetColonyName)
      useGameState.getState().advanceDays(finalDays)
      syncStats(updatedDelegates)
      announce({ kind: 'debate', fromColony: currentColony, toColony: targetColonyName, days: finalDays, eventMessage })
      return { success: true, cost: finalCost, daysTravel: finalDays, eventMessage }
      useGameState.getState().checkVictory()
    },
  }
})

// Make the map flags agree with the delegates from the first frame.
useColonyStore.getState().resetColonies()
