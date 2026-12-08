// The live game state for the 3D map. Today it holds one thing: the opening stats of each
// colony, which the banner flags show. The numbers come from the original text game
// (FoundersAndFactions-TheDeclaration/legacy/text-game) and are updated here as the game is
// ported over, so every flag re-reads them and never shows a stale value.
import { create } from 'zustand'

export interface ColonyStats {
  /** Delegates at full support, out of the colony's delegates. */
  support: [number, number]
  /** Postal subsidy in dollars. */
  subsidy: number
  /** Postal riders stationed in the colony. */
  riders: number
}

/** The opening position of each colony, exactly as the legacy text game starts it. */
export const STARTING_COLONY_STATS: Record<string, ColonyStats> = {
  'New Hampshire': { support: [0, 3], subsidy: 15, riders: 2 },
  Massachusetts: { support: [2, 5], subsidy: 15, riders: 4 },
  'Rhode Island': { support: [0, 2], subsidy: 15, riders: 0 },
  Connecticut: { support: [1, 4], subsidy: 15, riders: 3 },
  'New York': { support: [1, 8], subsidy: 20, riders: 3 },
  'New Jersey': { support: [0, 5], subsidy: 20, riders: 2 },
  Pennsylvania: { support: [1, 12], subsidy: 20, riders: 4 },
  Delaware: { support: [0, 3], subsidy: 20, riders: 0 },
  Maryland: { support: [0, 5], subsidy: 25, riders: 4 },
  Virginia: { support: [1, 7], subsidy: 25, riders: 6 },
  'North Carolina': { support: [0, 3], subsidy: 25, riders: 4 },
  'South Carolina': { support: [0, 4], subsidy: 20, riders: 2 },
  Georgia: { support: [0, 3], subsidy: 25, riders: 2 },
}

interface GameState {
  /** The live stats of each colony, keyed by colony name. */
  colonyStats: Record<string, ColonyStats>
  /** Where the Committee is working right now. */
  currentColony: string
  /** Change one colony's stats (for example when a delegate gains support). */
  setColonyStats: (name: string, patch: Partial<ColonyStats>) => void
  /** Replace every colony's stats at once. */
  setAllColonyStats: (next: Record<string, ColonyStats>) => void
  /** Move the Committee to another colony. */
  setCurrentColony: (name: string) => void
}

export const useGameStore = create<GameState>((set) => ({
  colonyStats: STARTING_COLONY_STATS,
  currentColony: 'Pennsylvania',
  setColonyStats: (name, patch) =>
    set((s) => {
      const cur = s.colonyStats[name]
      if (!cur) return s
      return { colonyStats: { ...s.colonyStats, [name]: { ...cur, ...patch } } }
    }),
  setAllColonyStats: (next) => set({ colonyStats: next }),
  setCurrentColony: (name) =>
    set((s) => (s.colonyStats[name] ? { currentColony: name } : s)),
}))
