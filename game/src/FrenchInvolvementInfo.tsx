// The French involvement's story: clicking the French man-of-war at sea, the British ship
// she is firing at, or any of the troops and wreckage in the north-east battle opens this
// window.
//
// France entered the war in 1778, two years after it began, and the alliance she signed with
// the new United States is what carried it to Yorktown. The window carries the owner's
// painting of Washington greeting Rochambeau.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import frenchInvolvementData from './legacy/frenchInvolvement.json'
import './storyPopup.css'

export default function FrenchInvolvementInfo() {
  const open = useUiStore((s) => s.frenchInvolvementOpen)
  const close = useUiStore((s) => s.closeFrenchInvolvement)
  if (!open) return null
  return (
    <StoryPopup
      title={frenchInvolvementData.title}
      image={frenchInvolvementData.image}
      imageAlt={frenchInvolvementData.imageAlt}
      intro={frenchInvolvementData.intro}
      sections={frenchInvolvementData.sections.flatMap((s) => [
        { heading: s.heading, text: '' },
        ...s.points.map((text) => ({ text, bullet: true })),
      ])}
      imageSize="small"
      onClose={close}
    />
  )
}
