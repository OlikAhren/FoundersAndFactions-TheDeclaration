// The British Floridas' story: clicking the "British Territory" lettering on the Florida
// peninsula, the British flag above it, or the fort beside it opens this window.
//
// Both Floridas stayed loyal to Britain throughout the war, and the window carries the
// owner's photograph of the Castillo de San Marcos at St. Augustine.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import floridaBritishData from './legacy/floridaBritish.json'
import './storyPopup.css'

export default function FloridaBritishInfo() {
  const open = useUiStore((s) => s.floridaBritishOpen)
  const close = useUiStore((s) => s.closeFloridaBritish)
  if (!open) return null
  const body = floridaBritishData.body as Array<{ text: string; bullet: boolean }>
  return (
    <StoryPopup
      title={floridaBritishData.title}
      image={floridaBritishData.image}
      imageAlt={floridaBritishData.imageAlt}
      // The body alternates paragraphs and the two bullets, and the order is the story.
      sections={body.map((b) => ({ text: b.text, bullet: b.bullet }))}
      imageSize="small"
      onClose={close}
    />
  )
}
