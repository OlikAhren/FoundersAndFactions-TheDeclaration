// The green wreck in the Gulf opens this window: she is the El Cazador, the Spanish
// treasure ship that went down in 1784 with a hold full of silver.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import treasureData from './legacy/treasure.json'
import './storyPopup.css'

export default function TreasureInfo() {
  const open = useUiStore((s) => s.treasureOpen)
  const close = useUiStore((s) => s.closeTreasure)
  if (!open) return null
  return (
    <StoryPopup
      title={treasureData.title}
      image={treasureData.image}
      imageAlt={treasureData.imageAlt}
      caption={treasureData.caption}
      intro={treasureData.intro}
      sections={treasureData.sections}
      imageSize="tiny"
      onClose={close}
    />
  )
}
