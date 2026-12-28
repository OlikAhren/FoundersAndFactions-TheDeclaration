// The British man-of-war's story: clicking any of the warships at sea opens this window.
//
// The ships of the line were the British Navy's backbone, and the war in America was fought
// as much at sea as on land. The window carries the owner's picture of a man-of-war firing
// her broadside.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import manOfWarData from './legacy/manOfWar.json'
import './storyPopup.css'

export default function ManOfWarInfo() {
  const open = useUiStore((s) => s.manOfWarOpen)
  const close = useUiStore((s) => s.closeManOfWar)
  if (!open) return null
  return (
    <StoryPopup
      title={manOfWarData.title}
      image={manOfWarData.image}
      imageAlt={manOfWarData.imageAlt}
      intro={manOfWarData.intro}
      sections={manOfWarData.sections.flatMap((s) => [
        { heading: s.heading, text: '' },
        ...s.points.map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
