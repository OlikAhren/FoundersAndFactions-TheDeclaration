// Cuba's story: the island and the Spanish flag planted on it open this window.
//
// No battles were fought on the island, but Havana's silver, ships and soldiers
// shaped the war from the far side of the Atlantic.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import cubaData from './legacy/cuba.json'
import './storyPopup.css'

export default function CubaInfo() {
  const open = useUiStore((s) => s.cubaOpen)
  const close = useUiStore((s) => s.closeCuba)
  if (!open) return null
  return (
    <StoryPopup
      title={cubaData.title}
      image={cubaData.image}
      imageAlt={cubaData.imageAlt}
      caption={cubaData.caption}
      intro={cubaData.intro}
      sections={cubaData.sections}
      onClose={close}
    />
  )
}
