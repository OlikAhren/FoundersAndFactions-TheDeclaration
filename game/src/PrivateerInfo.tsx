// The pirate ships open this window: the raiders of the war, and the fine line
// between a privateer and a pirate.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import privateerData from './legacy/privateers.json'
import './storyPopup.css'

export default function PrivateerInfo() {
  const open = useUiStore((s) => s.privateerOpen)
  const close = useUiStore((s) => s.closePrivateer)
  if (!open) return null
  return (
    <StoryPopup
      title={privateerData.title}
      image={privateerData.image}
      imageAlt={privateerData.imageAlt}
      caption={privateerData.caption}
      intro={privateerData.intro}
      sections={privateerData.sections}
      onClose={close}
    />
  )
}
