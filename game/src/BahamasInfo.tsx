// The Bahamas' story: the islands, the gunpowder kegs left on them and the boat flying the
// Gadsen flag all open this window.
//
// The raid of Nassau was the Marines' first landing ashore, and the flag that flies on the
// boat was Hopkins's own standard, so the fighting round the islands belongs with it.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import bahamasData from './legacy/bahamas.json'
import './storyPopup.css'

export default function BahamasInfo() {
  const open = useUiStore((s) => s.bahamasOpen)
  const close = useUiStore((s) => s.closeBahamas)
  if (!open) return null
  return (
    <StoryPopup
      title={bahamasData.title}
      image={bahamasData.image}
      imageAlt={bahamasData.imageAlt}
      caption={bahamasData.caption}
      sections={bahamasData.sections}
      onClose={close}
    />
  )
}
