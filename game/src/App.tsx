// The map page. The HUD, the parchment background and the map data are in the first-paint
// bundle; three.js and the scene live in a lazily loaded second chunk (SceneRoot) that is
// prefetched while the land mask decodes, so the browser can download both at once.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import TopBar from './TopBar'
import HurricaneInfo from './HurricaneInfo'
import ShipwreckInfo from './ShipwreckInfo'
import WhalingInfo from './WhalingInfo'
import BahamasInfo from './BahamasInfo'
import CubaInfo from './CubaInfo'
import TreasureInfo from './TreasureInfo'
import PrivateerInfo from './PrivateerInfo'
import DelawareEconomyInfo from './DelawareEconomyInfo'
import MarylandEconomyInfo from './MarylandEconomyInfo'
import AlamoInfo from './AlamoInfo'
import SpanishTerritoryInfo from './SpanishTerritoryInfo'
import SettlementsInfo from './SettlementsInfo'
import LighthouseInfo from './LighthouseInfo'
import ManOfWarInfo from './ManOfWarInfo'
import FrenchSettlementsInfo from './FrenchSettlementsInfo'
import FrenchInvolvementInfo from './FrenchInvolvementInfo'
import BritishTroopsInfo from './BritishTroopsInfo'
import BritishAppalachianInfo from './BritishAppalachianInfo'
import NativeTribesInfo from './NativeTribesInfo'
import FloridaBritishInfo from './FloridaBritishInfo'
import GreatLakesInfo from './GreatLakesInfo'
import FourteenthColonyInfo from './FourteenthColonyInfo'
import NewHampshireInfo from './NewHampshireInfo'
import MassachusettsInfo from './MassachusettsInfo'
import NewYorkInfo from './NewYorkInfo'
import ConnecticutInfo from './ConnecticutInfo'
import RhodeIslandInfo from './RhodeIslandInfo'
import NewJerseyInfo from './NewJerseyInfo'
import PennsylvaniaEconomyInfo from './PennsylvaniaEconomyInfo'
import PennsylvaniaReligionInfo from './PennsylvaniaReligionInfo'
import BritishPortTaxInfo from './BritishPortTaxInfo'
import TriangularTradeInfo from './TriangularTradeInfo'
import CommitteeOfFiveInfo from './CommitteeOfFiveInfo'
import SpanishPortsInfo from './SpanishPortsInfo'
import PostalRidersInfo from './PostalRidersInfo'
import ContinentalCurrencyInfo from './ContinentalCurrencyInfo'
import { loadMapField } from './terrain'
import { loadPalette } from './palette'
import { useGameState } from './gameState'
import { LOADING_LINES, pickOne } from './jokes'
import { pauseMusic, resumeMusic, setMusicVolume as applyMusicVolume, startMusic } from './music'
import { playClick } from './sound'
import './loading.css'

// The delegate panel carries the colony data and the portraits, so it loads on demand rather
// than with the first paint.
const ColonyPanel = lazy(() => import('./ColonyPanel'))
// The victory panel carries the delegate data, so it loads on demand like the colony panel.
const VictoryPanel = lazy(() => import('./VictoryPanel'))
// The defeat panel carries the same kind of news, the other way round.
const DefeatPanel = lazy(() => import('./DefeatPanel'))
const TravelDirector = lazy(() => import('./TravelDirector'))

/** The waiting screen: a headline, a joke, and a map unrolling itself as the progress. */
function LoadingScreen({ joke, progress }: { joke: string; progress: number }) {
  const pct = Math.max(0, Math.min(100, progress))
  return (
    <div className="load-screen">
      <div className="load-title">Game Loading…</div>
      <p className="load-joke">{joke}</p>
      <div className="load-map">
        <div className="load-map-sheet" style={{ width: `${pct}%` }} />
        <div className="load-map-roll" style={{ left: `calc(${pct}% - 16px)` }} />
      </div>
    </div>
  )
}

export default function App() {
  // The scene needs the land mask decoded before it can build terrain, borders and labels.
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const [Scene, setScene] = useState<ComponentType | null>(null)
  // The map's unrolling is the progress bar, so the percentage has to be tracked here and
  // handed to the waiting screen — it must not restart when the scene chunk arrives.
  const [progress, setProgress] = useState(0)
  const shown = useRef(0)
  const joke = useMemo(() => pickOne(LOADING_LINES), [])

  useEffect(() => { loadMapField().then(() => setReady(true), () => setError(true)) }, [])

  // The background music starts on the player's first click, tap or key press: browsers
  // block audio until the page has been interacted with. It follows the Music setting.
  useEffect(() => {
    const begin = () => {
      startMusic()
      window.removeEventListener('pointerdown', begin)
      window.removeEventListener('keydown', begin)
    }
    window.addEventListener('pointerdown', begin)
    window.addEventListener('keydown', begin)
    return () => {
      window.removeEventListener('pointerdown', begin)
      window.removeEventListener('keydown', begin)
    }
  }, [])

  // Every button makes a small click, wherever it is: the menu, the delegate panel, the
  // pop-up windows. The listener is on the document, so no panel has to ask for it.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (!target.closest('button, [role="button"], summary')) return
      playClick()
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  // Keep the playing music in step with the Music slider and its mute box in the menu.
  const musicVolume = useGameState((s) => s.audio.music)
  const musicOn = useGameState((s) => s.audio.musicOn)
  useEffect(() => {
    applyMusicVolume(musicVolume)
  }, [musicVolume, musicOn])

  // The music stops while the tab is in the background and comes back with it.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) pauseMusic()
      else resumeMusic()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])
  // Colours and border ink can be changed from the map editor; fetch them at startup.
  useEffect(() => { void loadPalette() }, [])
  // Start the scene chunk downloading straight away: it runs in parallel with the mask decode.
  useEffect(() => {
    import('./SceneRoot').then(
      (mod) => setScene(() => mod.default),
      () => setScene(() => null),
    )
  }, [])

  // Creep the unrolling map along while the game loads, then run it out to the end.
  useEffect(() => {
    if (ready && Scene) return
    let raf = 0
    const tick = () => {
      shown.current = Math.min(92, shown.current + 0.12)
      setProgress(shown.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [ready, Scene])

  // Once everything is here, finish the unroll quickly before the map takes over.
  useEffect(() => {
    if (!ready || !Scene) return
    let raf = 0
    const finish = () => {
      // Ease out to the end rather than jumping, so the map never snaps open.
      shown.current = shown.current + (100 - shown.current) * 0.12
      if (shown.current > 99.5) shown.current = 100
      setProgress(shown.current)
      if (shown.current < 100) raf = requestAnimationFrame(finish)
    }
    raf = requestAnimationFrame(finish)
    return () => cancelAnimationFrame(raf)
  }, [ready, Scene])

  if (error) return <div style={{ color: '#eee', padding: 20 }}>The map could not be loaded.</div>
  if (!ready || !Scene || progress < 100) return <LoadingScreen joke={joke} progress={progress} />
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <Scene />
      <TopBar />
      <Suspense fallback={null}>
        <VictoryPanel />
      </Suspense>
      <Suspense fallback={null}>
        <DefeatPanel />
      </Suspense>
      <Suspense fallback={null}>
        <ColonyPanel />
      </Suspense>
      <Suspense fallback={null}>
        <TravelDirector />
      </Suspense>
      <HurricaneInfo />
      <ShipwreckInfo />
      <WhalingInfo />
      <BahamasInfo />
      <CubaInfo />
      <TreasureInfo />
      <PrivateerInfo />
      <DelawareEconomyInfo />
      <MarylandEconomyInfo />
      <AlamoInfo />
      <SpanishTerritoryInfo />
      <SettlementsInfo />
      <LighthouseInfo />
      <ManOfWarInfo />
      <FrenchSettlementsInfo />
      <FrenchInvolvementInfo />
      <BritishTroopsInfo />
      <BritishAppalachianInfo />
      <NativeTribesInfo />
      <FloridaBritishInfo />
      <GreatLakesInfo />
      <FourteenthColonyInfo />
      <NewHampshireInfo />
      <MassachusettsInfo />
      <NewYorkInfo />
      <ConnecticutInfo />
      <RhodeIslandInfo />
      <NewJerseyInfo />
      <PennsylvaniaEconomyInfo />
      <PennsylvaniaReligionInfo />
      <BritishPortTaxInfo />
      <TriangularTradeInfo />
      <CommitteeOfFiveInfo />
      <SpanishPortsInfo />
      <PostalRidersInfo />
      <ContinentalCurrencyInfo />
    </div>
  )
}
