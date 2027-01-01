// Pennsylvania's religious experiment: clicking the church at the south-west corner of
// the colony opens this window.
//
// The owner's picture of Christ Church, Philadelphia, with its white spire above the
// brick houses and the busy street.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import religionData from './legacy/pennsylvaniaReligion.json'
import './storyPopup.css'

export default function PennsylvaniaReligionInfo() {
  const open = useUiStore((s) => s.pennsylvaniaReligionOpen)
  const close = useUiStore((s) => s.closePennsylvaniaReligion)
  if (!open) return null
  const sections = religionData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={religionData.title}
      image={religionData.image}
      imageAlt={religionData.imageAlt}
      intro={religionData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading ? [{ heading: s.heading, text: s.text ?? '' }] : []),
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
