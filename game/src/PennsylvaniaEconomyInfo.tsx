// Pennsylvania's economy: clicking the livestock pen or the brick works in the colony
// opens this window.
//
// The owner's picture of Philadelphia in 1776, looking down from the State House over the
// workshops, the fields and the river.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import pennsylvaniaData from './legacy/pennsylvania.json'
import './storyPopup.css'

export default function PennsylvaniaEconomyInfo() {
  const open = useUiStore((s) => s.pennsylvaniaOpen)
  const close = useUiStore((s) => s.closePennsylvania)
  if (!open) return null
  const sections = pennsylvaniaData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={pennsylvaniaData.title}
      image={pennsylvaniaData.image}
      imageAlt={pennsylvaniaData.imageAlt}
      intro={pennsylvaniaData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading ? [{ heading: s.heading, text: s.text ?? '' }] : []),
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
