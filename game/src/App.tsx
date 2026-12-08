// The map page. The HUD, the parchment background and the map data are in the first-paint
// bundle; three.js and the scene live in a lazily loaded second chunk (SceneRoot) that is
// prefetched while the land mask decodes, so the browser can download both at once.
import { lazy, Suspense, useEffect, useState } from 'react'
import TopBar from './TopBar'
import { loadMapField } from './terrain'
import { loadPalette } from './palette'

const SceneRoot = lazy(() => import('./SceneRoot'))

const LOADING = {
  position: 'fixed' as const,
  inset: 0,
  background: '#101a24',
  color: '#d9c49b',
  fontFamily: 'Georgia, serif',
  padding: 20,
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
  if (!ready) return <div style={LOADING}>Unrolling the map…</div>
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <Suspense fallback={<div style={LOADING}>Unrolling the map…</div>}>
        <SceneRoot />
      </Suspense>
      <TopBar />
    </div>
  )
}
