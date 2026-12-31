// New Hampshire's economy: clicking the saw or the stack of logs in the colony's
// lumber yard opens this window.
//
// The window carries the owner's picture of a sawmill on a riverbank, and the story of a
// colony whose timber, ships and harbours were turned from profit to war.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import newHampshireData from './legacy/newHampshire.json'
import './storyPopup.css'

export default function NewHampshireInfo() {
  const open = useUiStore((s) => s.newHampshireOpen)
  const close = useUiStore((s) => s.closeNewHampshire)
  if (!open) return null
  const sections = newHampshireData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={newHampshireData.title}
      image={newHampshireData.image}
      imageAlt={newHampshireData.imageAlt}
      intro={newHampshireData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading ? [{ heading: s.heading, text: s.text ?? '' }] : []),
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
