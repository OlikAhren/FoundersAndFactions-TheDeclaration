// Massachusetts' and Maine's economy: clicking the coil of rope with its anchor, or the
// little red fishing boat off the lighthouse, opens this window.
//
// The rope is cordage, one of Boston's biggest trades, and the boat is New England's fishing
// fleet. The window carries the owner's picture of the Boston Tea Party.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import massachusettsData from './legacy/massachusetts.json'
import './storyPopup.css'

export default function MassachusettsInfo() {
  const open = useUiStore((s) => s.massachusettsOpen)
  const close = useUiStore((s) => s.closeMassachusetts)
  if (!open) return null
  const sections = massachusettsData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={massachusettsData.title}
      image={massachusettsData.image}
      imageAlt={massachusettsData.imageAlt}
      intro={massachusettsData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading ? [{ heading: s.heading, text: s.text ?? '' }] : []),
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
