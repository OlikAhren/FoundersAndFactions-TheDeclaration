// The burning sloop's story: clicking the wreck off Rhode Island opens this window.
//
// The Liberty was John Hancock's sloop. The British took her in Boston harbour and turned
// her into a patrol ship, and the Rhode Islanders burned her off Goat Island. The window
// carries the owner's picture of the seizure in Boston harbour and the history behind it.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import libertyData from './legacy/liberty.json'
import './storyPopup.css'

export default function ShipwreckInfo() {
  const open = useUiStore((s) => s.shipwreckOpen)
  const close = useUiStore((s) => s.closeShipwreck)
  if (!open) return null
  return (
    <StoryPopup
      title={libertyData.title}
      image={libertyData.image}
      imageAlt={libertyData.imageAlt}
      caption={libertyData.caption}
      intro={libertyData.intro}
      sections={libertyData.points.map((text) => ({ text }))}
      bullets
      imageSize="small"
      onClose={close}
    />
  )
}
