// UI state that both the map and the top bar need to share.
//
// Two things live here: the Grand Union flag sheet, which the menu button opens and clicking
// the Grand Union flag on the map opens too, and the delegate panel's auto-hide setting.
// The store lives here rather than inside either component.
import { create } from 'zustand'

const AUTO_HIDE_KEY = 'declaration1776-auto-hide-panel'

/** Whether the player has chosen to auto-hide the delegate panel. Off until they say so. */
function readAutoHide(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(AUTO_HIDE_KEY) === '1'
  } catch {
    return false
  }
}

function writeAutoHide(value: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(AUTO_HIDE_KEY, value ? '1' : '0')
  } catch {
    /* a private browser may refuse: the setting simply does not persist */
  }
}

interface UiState {
  /** True while the Grand Union flag sheet is on screen. */
  flagSheetOpen: boolean
  openFlagSheet: () => void
  closeFlagSheet: () => void
  /** Bumped when the map is clicked, so the HUD menu can close. */
  mapClicks: number
  /** Tell the HUD menu that the map was clicked under it. */
  closeMenu: () => void
  /** True when the delegate panel should close when the player clicks away from it. */
  autoHidePanel: boolean
  setAutoHidePanel: (value: boolean) => void
}

export const useUiStore = create<UiState>((set) => ({
  flagSheetOpen: false,
  openFlagSheet: () => set({ flagSheetOpen: true }),
  closeFlagSheet: () => set({ flagSheetOpen: false }),
  mapClicks: 0,
  closeMenu: () => set((s) => ({ mapClicks: s.mapClicks + 1 })),
  autoHidePanel: readAutoHide(),
  setAutoHidePanel: (value) => {
    writeAutoHide(value)
    set({ autoHidePanel: value })
  },
}))
