// The travel orders on the map: a postal rider carrying a letter to another colony, the
// Committee's carriage and buggy setting out for a new destination, and a British party
// that intercepts a rider. The map scene plays these out; the panel and the store start them.
import { create } from 'zustand'

export type TravelKind = 'rider' | 'carriage' | 'british'

export interface TravelMove {
  id: string
  kind: TravelKind
  /** The colony the sprite starts from. */
  fromColony: string
  /** The colony the sprite is headed for. */
  toColony: string
  /** When the move began, in milliseconds since the epoch. */
  startedAt: number
  /** How long the crossing takes. */
  durationMs: number
  /** For a carriage ride: how many game days it covers, and the date it set out from. */
  days?: number
  startDate?: string
  /** For the British column: where it stands now, and where it is going. */
  fromPos?: { x: number; z: number }
  toPos?: { x: number; z: number }
}

interface TravelState {
  moves: TravelMove[]
  /** The colony the Committee's carriage is standing in. */
  carriageColony: string
  /** Start a move and return its id. */
  addMove: (m: Omit<TravelMove, 'id'>) => string
  /** Take a move off the map. */
  removeMove: (id: string) => void
  /** Clear every move (a restart). */
  clear: () => void
  /** Record where the carriage has arrived. */
  setCarriageColony: (colony: string) => void
  /** Where the British column is standing at the moment. */
  britishPost: { x: number; z: number }
  /** Record where the British column has come to rest. */
  setBritishPost: (pos: { x: number; z: number }) => void
  /** Take any column already on the map off it. */
  clearBritish: () => void
}

let counter = 0

export const useTravelStore = create<TravelState>((set) => ({
  moves: [],
  carriageColony: 'Pennsylvania',
  addMove: (m) => {
    counter += 1
    const id = `travel-${counter}`
    set((s) => ({ moves: [...s.moves, { ...m, id }] }))
    return id
  },
  removeMove: (id) => set((s) => ({ moves: s.moves.filter((m) => m.id !== id) })),
  clear: () => set({ moves: [] }),
  setCarriageColony: (colony) => set({ carriageColony: colony }),
  // The troops begin north of the word MASSACHUSETTS, clear of the standing garrison
  // that holds the ground over the name.
  britishPost: { x: (0.687 - 0.5) * 310, z: (0.3560 - 0.5) * 726 },
  setBritishPost: (pos) => set({ britishPost: pos }),
  clearBritish: () => set((s) => ({ moves: s.moves.filter((m) => m.kind !== 'british') })),
}))
