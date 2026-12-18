// The western Spanish holding: the words on the ground, the flag beside them, the
// two forts and the row of cabins all open this window.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import territoryData from './legacy/spanishTerritory.json'
import './storyPopup.css'

export default function SpanishTerritoryInfo() {
  const open = useUiStore((s) => s.spanishTerritoryOpen)
  const close = useUiStore((s) => s.closeSpanishTerritory)
  if (!open) return null
  return (
    <StoryPopup
      title={territoryData.title}
      image={territoryData.image}
      imageAlt={territoryData.imageAlt}
      intro={territoryData.intro}
      sections={territoryData.sections}
      onClose={close}
    />
  )
}
