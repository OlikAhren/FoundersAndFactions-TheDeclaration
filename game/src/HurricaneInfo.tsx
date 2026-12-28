// The hurricane's story: clicking the storm over the Gulf opens this window.
//
// The storm is one of the few things on the map that a player can touch, and it is the one
// that best shows how the storms decided the war: six hurricanes that changed the course of
// the Revolution. The window carries the old engraving of a ship foundering in the swell.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import hurricaneData from './legacy/hurricanes.json'
import './storyPopup.css'

const storms = hurricaneData.storms

export default function HurricaneInfo() {
  const open = useUiStore((s) => s.hurricaneOpen)
  const close = useUiStore((s) => s.closeHurricane)
  if (!open) return null
  return (
    <StoryPopup
      title={hurricaneData.title}
      image="hurricane-1780.jpg"
      imageAlt="An engraving of a ship foundering in a great storm at sea"
      sections={storms.flatMap((s) => [
        { heading: `${s.name} (${s.date})`, text: '' },
        ...s.points.map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
