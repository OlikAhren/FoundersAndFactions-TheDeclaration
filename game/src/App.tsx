// The map page. The HUD, the parchment background and the map data are in the first-paint
// bundle; three.js and the scene live in a lazily loaded second chunk (SceneRoot) that is
// prefetched while the land mask decodes, so the browser can download both at once.
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import TopBar from './TopBar'
import { loadMapField } from './terrain'
import { loadPalette } from './palette'
import { LOADING_LINES, pickOne } from './jokes'
import './loading.css'

const SceneRoot = lazy(() => import('./SceneRoot'))

/** The waiting screen: a headline, a joke, and a map unrolling itself. */
function LoadingScreen() {
  const joke = useMemo(() => pickOne(LOADING_LINES), [])
  return (
    <div className="load-screen">
      <div className="load-title">Game Loading…</div>
      <p className="load-joke">{joke}</p>
      <div className="load-map">
        <div className="load-map-sheet" />
        <div className="load-map-roll" />
      </div>
      <div className="load-bar">
        <div className="load-bar-fill" />
      </div>
    </div>
  )
}

export default function App() {
  // The scene needs the land mask decoded before it can build terrain, borders and labels.
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => { loadMapField().then(() => setReady(true), () => setError(true)) }, [])
  // Colours and border ink can be changed from the map editor; fetch them at startup.
  useEffect(() => { void loadPalette() }, [])
  // Start the scene chunk downloading straight away: it runs in parallel with the mask decode.
  useEffect(() => { void import('./SceneRoot') }, [])
  if (error) return <div style={{ color: '#eee', padding: 20 }}>The map could not be loaded.</div>
  if (!ready) return <LoadingScreen />
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <Suspense fallback={<LoadingScreen />}>
        <SceneRoot />
      </Suspense>
      <TopBar />
    </div>
  )
}
