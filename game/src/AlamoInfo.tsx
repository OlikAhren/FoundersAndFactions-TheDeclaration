// The Alamo on the map opens this window: in 1776 it was a Spanish mission,
// sixty years before the battle that made its name.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import alamoData from './legacy/alamo.json'
import './storyPopup.css'

export default function AlamoInfo() {
  const open = useUiStore((s) => s.alamoOpen)
  const close = useUiStore((s) => s.closeAlamo)
  if (!open) return null
  return (
    <StoryPopup
      title={alamoData.title}
      image={alamoData.image}
      imageAlt={alamoData.imageAlt}
      intro={alamoData.intro}
      sections={alamoData.sections}
      onClose={close}
    />
  )
}
