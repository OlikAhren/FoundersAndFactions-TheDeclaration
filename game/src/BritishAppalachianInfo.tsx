// The British territory's story: clicking the big British flag along the Appalachian crest,
// or the "British Territory" lettering beside it, opens this window.
//
// The land west of the colonies was claimed by Britain on paper but held by nobody in
// practice. The window carries the owner's picture of the mountains at sunrise.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import britishAppalachianData from './legacy/britishAppalachian.json'
import './storyPopup.css'

export default function BritishAppalachianInfo() {
  const open = useUiStore((s) => s.britishAppalachianOpen)
  const close = useUiStore((s) => s.closeBritishAppalachian)
  if (!open) return null
  const sections = britishAppalachianData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={britishAppalachianData.title}
      image={britishAppalachianData.image}
      imageAlt={britishAppalachianData.imageAlt}
      intro={britishAppalachianData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading ? [{ heading: s.heading, text: s.text ?? '' }] : []),
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      imageSize="small"
      onClose={close}
    />
  )
}
