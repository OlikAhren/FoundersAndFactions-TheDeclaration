// New Jersey's economy: clicking the stack of rifles or the stack of field guns at the
// bottom of the colony opens this window.
//
// The guns stand for the colony's iron: the Highland furnaces that cast shot for the
// Continental Army. The window carries the owner's picture of Washington's crossing of
// the Delaware.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import newJerseyData from './legacy/newJersey.json'
import './storyPopup.css'

export default function NewJerseyInfo() {
  const open = useUiStore((s) => s.newJerseyOpen)
  const close = useUiStore((s) => s.closeNewJersey)
  if (!open) return null
  const sections = newJerseyData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={newJerseyData.title}
      image={newJerseyData.image}
      imageAlt={newJerseyData.imageAlt}
      intro={newJerseyData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading ? [{ heading: s.heading, text: s.text ?? '' }] : []),
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
