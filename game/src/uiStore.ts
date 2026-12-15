// UI state that both the map and the top bar need to share.
//
// Right now that is one thing: the Grand Union flag sheet. The menu button opens it, and
// clicking the Grand Union flag on the map opens it too, so the store lives here rather
// than inside either component.
import { create } from 'zustand'

interface UiState {
  /** True while the Grand Union flag sheet is on screen. */
  flagSheetOpen: boolean
  openFlagSheet: () => void
  closeFlagSheet: () => void
}

export const useUiStore = create<UiState>((set) => ({
  flagSheetOpen: false,
  openFlagSheet: () => set({ flagSheetOpen: true }),
  closeFlagSheet: () => set({ flagSheetOpen: false }),
}))
