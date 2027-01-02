// UI state that both the map and the top bar need to share.
//
// Four things live here: the Grand Union flag sheet, which the menu button opens and clicking
// the Grand Union flag on the map opens too; the delegate panel's auto-hide setting; History
// Mode, which hides a delegate's support until the player has read about them; and how long
// the result notices stay up. The store lives here rather than inside either component.
import { create } from 'zustand'

const AUTO_HIDE_KEY = 'declaration1776-auto-hide-panel'
const HISTORY_KEY = 'declaration1776-history-mode'
const NOTICE_SECONDS_KEY = 'declaration1776-notice-seconds'

/** How long a result notice stays up, in seconds. */
export const MIN_NOTICE_SECONDS = 10
export const MAX_NOTICE_SECONDS = 99
export const DEFAULT_NOTICE_SECONDS = 20

function readFlag(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return fallback
    return raw === '1'
  } catch {
    return fallback
  }
}

function writeFlag(key: string, value: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, value ? '1' : '0')
  } catch {
    /* a private browser may refuse: the setting simply does not persist */
  }
}

function readNoticeSeconds(): number {
  if (typeof window === 'undefined') return DEFAULT_NOTICE_SECONDS
  try {
    const stored = window.localStorage.getItem(NOTICE_SECONDS_KEY)
    if (stored === null) return DEFAULT_NOTICE_SECONDS
    const raw = Number(stored)
    if (!Number.isFinite(raw)) return DEFAULT_NOTICE_SECONDS
    return Math.min(MAX_NOTICE_SECONDS, Math.max(MIN_NOTICE_SECONDS, Math.round(raw)))
  } catch {
    return DEFAULT_NOTICE_SECONDS
  }
}

function writeNoticeSeconds(value: number): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(NOTICE_SECONDS_KEY, String(value))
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
  /**
   * History Mode: a delegate's support is hidden until the player has read about them.
   * On by default, so students meet the characters before they see how they stand.
   */
  historyMode: boolean
  setHistoryMode: (value: boolean) => void
  /** How long the result notices stay up, in seconds. */
  noticeSeconds: number
  setNoticeSeconds: (value: number) => void
  /** The delegates whose support the player has revealed, by delegate id. */
  revealed: Record<string, boolean>
  revealSupport: (delegateId: string) => void
  /** True while the hurricane's story is on screen. */
  hurricaneOpen: boolean
  openHurricane: () => void
  closeHurricane: () => void
  /** True while the burning sloop's story is on screen. */
  shipwreckOpen: boolean
  openShipwreck: () => void
  closeShipwreck: () => void
  /** True while the whales' story is on screen. */
  whalingOpen: boolean
  openWhaling: () => void
  closeWhaling: () => void
  /** True while the Bahamas' story is on screen. */
  bahamasOpen: boolean
  openBahamas: () => void
  closeBahamas: () => void
  /** True while Cuba's story is on screen. */
  cubaOpen: boolean
  openCuba: () => void
  closeCuba: () => void
  /** True while the Gulf treasure story is on screen. */
  treasureOpen: boolean
  openTreasure: () => void
  closeTreasure: () => void
  /** True while the story of the privateers is on screen. */
  privateerOpen: boolean
  openPrivateer: () => void
  closePrivateer: () => void
  /** True while the story of Delaware's economy is on screen. */
  delawareEconomyOpen: boolean
  openDelawareEconomy: () => void
  closeDelawareEconomy: () => void
  /** True while the story of Maryland's economy is on screen. */
  marylandEconomyOpen: boolean
  openMarylandEconomy: () => void
  closeMarylandEconomy: () => void
  /** True while the story of the Alamo is on screen. */
  alamoOpen: boolean
  openAlamo: () => void
  closeAlamo: () => void
  /** True while the story of the Spanish territory is on screen. */
  spanishTerritoryOpen: boolean
  openSpanishTerritory: () => void
  closeSpanishTerritory: () => void
  /** True while the story of the French and Spanish settlements is on screen. */
  settlementsOpen: boolean
  openSettlements: () => void
  closeSettlements: () => void
  /** True while the lighthouse's story is on screen. */
  lighthouseOpen: boolean
  openLighthouse: () => void
  closeLighthouse: () => void
  /** True while the British man-of-war's story is on screen. */
  manOfWarOpen: boolean
  openManOfWar: () => void
  closeManOfWar: () => void
  /** True while the northern French-Canadian settlements' story is on screen. */
  frenchSettlementsOpen: boolean
  openFrenchSettlements: () => void
  closeFrenchSettlements: () => void
  /** True while the French involvement in the Revolution is on screen. */
  frenchInvolvementOpen: boolean
  openFrenchInvolvement: () => void
  closeFrenchInvolvement: () => void
  /** True while the British troops' story is on screen. */
  britishTroopsOpen: boolean
  openBritishTroops: () => void
  closeBritishTroops: () => void
  /** True while the story of the British territory west of the colonies is on screen. */
  britishAppalachianOpen: boolean
  openBritishAppalachian: () => void
  closeBritishAppalachian: () => void
  /** True while the story of the Native American nations is on screen. */
  nativeTribesOpen: boolean
  openNativeTribes: () => void
  closeNativeTribes: () => void
  /** True while the story of the British Floridas is on screen. */
  floridaBritishOpen: boolean
  openFloridaBritish: () => void
  closeFloridaBritish: () => void
  /** True while the story of the Great Lakes is on screen. */
  greatLakesOpen: boolean
  openGreatLakes: () => void
  closeGreatLakes: () => void
  /** True while the story of the northern territories is on screen. */
  fourteenthColonyOpen: boolean
  openFourteenthColony: () => void
  closeFourteenthColony: () => void
  /** True while the story of New Hampshire's economy is on screen. */
  newHampshireOpen: boolean
  openNewHampshire: () => void
  closeNewHampshire: () => void
  /** True while the story of Massachusetts' and Maine's economy is on screen. */
  massachusettsOpen: boolean
  openMassachusetts: () => void
  closeMassachusetts: () => void
  /** True while the story of New York's economy is on screen. */
  newYorkOpen: boolean
  openNewYork: () => void
  closeNewYork: () => void
  /** True while the story of Connecticut's economy is on screen. */
  connecticutOpen: boolean
  openConnecticut: () => void
  closeConnecticut: () => void
  /** True while the story of Rhode Island's economy is on screen. */
  rhodeIslandOpen: boolean
  openRhodeIsland: () => void
  closeRhodeIsland: () => void
  /** True while the story of New Jersey's economy is on screen. */
  newJerseyOpen: boolean
  openNewJersey: () => void
  closeNewJersey: () => void
  /** True while the story of Pennsylvania's economy is on screen. */
  pennsylvaniaOpen: boolean
  openPennsylvania: () => void
  closePennsylvania: () => void
  /** True while the story of Pennsylvania's religious experiment is on screen. */
  pennsylvaniaReligionOpen: boolean
  openPennsylvaniaReligion: () => void
  closePennsylvaniaReligion: () => void
  /** True while the story of British port tax collection is on screen. */
  britishPortTaxOpen: boolean
  openBritishPortTax: () => void
  closeBritishPortTax: () => void
  /** True while the story of the triangular trade is on screen. */
  triangularTradeOpen: boolean
  openTriangularTrade: () => void
  closeTriangularTrade: () => void
  /** True while the story of the Committee of Five is on screen. */
  committeeOfFiveOpen: boolean
  openCommitteeOfFive: () => void
  closeCommitteeOfFive: () => void
  /** True while the story of the post riders is on screen. */
  postRidersOpen: boolean
  openPostRiders: () => void
  closePostRiders: () => void
  /** True while the story of the Continental currency is on screen. */
  continentalCurrencyOpen: boolean
  openContinentalCurrency: () => void
  closeContinentalCurrency: () => void
  /** True while the story of the Spanish ports is on screen. */
  spanishPortsOpen: boolean
  openSpanishPorts: () => void
  closeSpanishPorts: () => void
}

export const useUiStore = create<UiState>((set) => ({
  flagSheetOpen: false,
  openFlagSheet: () => set({ flagSheetOpen: true }),
  closeFlagSheet: () => set({ flagSheetOpen: false }),
  mapClicks: 0,
  closeMenu: () => set((s) => ({ mapClicks: s.mapClicks + 1 })),
  autoHidePanel: readFlag(AUTO_HIDE_KEY, false),
  setAutoHidePanel: (value) => {
    writeFlag(AUTO_HIDE_KEY, value)
    set({ autoHidePanel: value })
  },
  historyMode: readFlag(HISTORY_KEY, true),
  setHistoryMode: (value) => {
    writeFlag(HISTORY_KEY, value)
    set({ historyMode: value })
  },
  noticeSeconds: readNoticeSeconds(),
  setNoticeSeconds: (value) => {
    const clamped = Math.min(MAX_NOTICE_SECONDS, Math.max(MIN_NOTICE_SECONDS, Math.round(value)))
    writeNoticeSeconds(clamped)
    set({ noticeSeconds: clamped })
  },
  revealed: {},
  revealSupport: (delegateId) => set((s) => ({ revealed: { ...s.revealed, [delegateId]: true } })),
  hurricaneOpen: false,
  openHurricane: () => set({ hurricaneOpen: true }),
  closeHurricane: () => set({ hurricaneOpen: false }),
  shipwreckOpen: false,
  openShipwreck: () => set({ shipwreckOpen: true }),
  closeShipwreck: () => set({ shipwreckOpen: false }),
  whalingOpen: false,
  openWhaling: () => set({ whalingOpen: true }),
  closeWhaling: () => set({ whalingOpen: false }),
  bahamasOpen: false,
  openBahamas: () => set({ bahamasOpen: true }),
  closeBahamas: () => set({ bahamasOpen: false }),
  cubaOpen: false,
  openCuba: () => set({ cubaOpen: true }),
  closeCuba: () => set({ cubaOpen: false }),
  treasureOpen: false,
  openTreasure: () => set({ treasureOpen: true }),
  closeTreasure: () => set({ treasureOpen: false }),
  privateerOpen: false,
  openPrivateer: () => set({ privateerOpen: true }),
  closePrivateer: () => set({ privateerOpen: false }),
  delawareEconomyOpen: false,
  openDelawareEconomy: () => set({ delawareEconomyOpen: true }),
  closeDelawareEconomy: () => set({ delawareEconomyOpen: false }),
  marylandEconomyOpen: false,
  openMarylandEconomy: () => set({ marylandEconomyOpen: true }),
  closeMarylandEconomy: () => set({ marylandEconomyOpen: false }),
  alamoOpen: false,
  openAlamo: () => set({ alamoOpen: true }),
  closeAlamo: () => set({ alamoOpen: false }),
  spanishTerritoryOpen: false,
  openSpanishTerritory: () => set({ spanishTerritoryOpen: true }),
  closeSpanishTerritory: () => set({ spanishTerritoryOpen: false }),
  settlementsOpen: false,
  openSettlements: () => set({ settlementsOpen: true }),
  closeSettlements: () => set({ settlementsOpen: false }),
  lighthouseOpen: false,
  openLighthouse: () => set({ lighthouseOpen: true }),
  closeLighthouse: () => set({ lighthouseOpen: false }),
  manOfWarOpen: false,
  openManOfWar: () => set({ manOfWarOpen: true }),
  closeManOfWar: () => set({ manOfWarOpen: false }),
  frenchSettlementsOpen: false,
  openFrenchSettlements: () => set({ frenchSettlementsOpen: true }),
  closeFrenchSettlements: () => set({ frenchSettlementsOpen: false }),
  frenchInvolvementOpen: false,
  openFrenchInvolvement: () => set({ frenchInvolvementOpen: true }),
  closeFrenchInvolvement: () => set({ frenchInvolvementOpen: false }),
  britishTroopsOpen: false,
  openBritishTroops: () => set({ britishTroopsOpen: true }),
  closeBritishTroops: () => set({ britishTroopsOpen: false }),
  britishAppalachianOpen: false,
  openBritishAppalachian: () => set({ britishAppalachianOpen: true }),
  closeBritishAppalachian: () => set({ britishAppalachianOpen: false }),
  nativeTribesOpen: false,
  openNativeTribes: () => set({ nativeTribesOpen: true }),
  closeNativeTribes: () => set({ nativeTribesOpen: false }),
  floridaBritishOpen: false,
  openFloridaBritish: () => set({ floridaBritishOpen: true }),
  closeFloridaBritish: () => set({ floridaBritishOpen: false }),
  greatLakesOpen: false,
  openGreatLakes: () => set({ greatLakesOpen: true }),
  closeGreatLakes: () => set({ greatLakesOpen: false }),
  fourteenthColonyOpen: false,
  openFourteenthColony: () => set({ fourteenthColonyOpen: true }),
  closeFourteenthColony: () => set({ fourteenthColonyOpen: false }),
  newHampshireOpen: false,
  openNewHampshire: () => set({ newHampshireOpen: true }),
  closeNewHampshire: () => set({ newHampshireOpen: false }),
  massachusettsOpen: false,
  openMassachusetts: () => set({ massachusettsOpen: true }),
  closeMassachusetts: () => set({ massachusettsOpen: false }),
  newYorkOpen: false,
  openNewYork: () => set({ newYorkOpen: true }),
  closeNewYork: () => set({ newYorkOpen: false }),
  connecticutOpen: false,
  openConnecticut: () => set({ connecticutOpen: true }),
  closeConnecticut: () => set({ connecticutOpen: false }),
  rhodeIslandOpen: false,
  openRhodeIsland: () => set({ rhodeIslandOpen: true }),
  closeRhodeIsland: () => set({ rhodeIslandOpen: false }),
  newJerseyOpen: false,
  openNewJersey: () => set({ newJerseyOpen: true }),
  closeNewJersey: () => set({ newJerseyOpen: false }),
  pennsylvaniaOpen: false,
  openPennsylvania: () => set({ pennsylvaniaOpen: true }),
  closePennsylvania: () => set({ pennsylvaniaOpen: false }),
  pennsylvaniaReligionOpen: false,
  openPennsylvaniaReligion: () => set({ pennsylvaniaReligionOpen: true }),
  closePennsylvaniaReligion: () => set({ pennsylvaniaReligionOpen: false }),
  britishPortTaxOpen: false,
  openBritishPortTax: () => set({ britishPortTaxOpen: true }),
  closeBritishPortTax: () => set({ britishPortTaxOpen: false }),
  triangularTradeOpen: false,
  openTriangularTrade: () => set({ triangularTradeOpen: true }),
  closeTriangularTrade: () => set({ triangularTradeOpen: false }),
  committeeOfFiveOpen: false,
  openCommitteeOfFive: () => set({ committeeOfFiveOpen: true }),
  closeCommitteeOfFive: () => set({ committeeOfFiveOpen: false }),
  postRidersOpen: false,
  openPostRiders: () => set({ postRidersOpen: true }),
  closePostRiders: () => set({ postRidersOpen: false }),
  continentalCurrencyOpen: false,
  openContinentalCurrency: () => set({ continentalCurrencyOpen: true }),
  closeContinentalCurrency: () => set({ continentalCurrencyOpen: false }),
  spanishPortsOpen: false,
  openSpanishPorts: () => set({ spanishPortsOpen: true }),
  closeSpanishPorts: () => set({ spanishPortsOpen: false }),
}))
