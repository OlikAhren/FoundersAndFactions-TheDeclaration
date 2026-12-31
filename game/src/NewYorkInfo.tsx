// New York's economy: clicking the sawmill in the northern woods, or the wheat in the
// Hudson valley, opens this window.
//
// The mill and the crop are the two halves of the colony's wealth - the raw timber and the
// grain that came in on it - and by 1776 the war had torn the two apart. The window carries
// the owner's picture of the burning of New York.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import newYorkData from './legacy/newYork.json'
import './storyPopup.css'

export default function NewYorkInfo() {
  const open = useUiStore((s) => s.newYorkOpen)
  const close = useUiStore((s) => s.closeNewYork)
  if (!open) return null
  const sections = newYorkData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={newYorkData.title}
      image={newYorkData.image}
      imageAlt={newYorkData.imageAlt}
      intro={newYorkData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading ? [{ heading: s.heading, text: s.text ?? '' }] : []),
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
