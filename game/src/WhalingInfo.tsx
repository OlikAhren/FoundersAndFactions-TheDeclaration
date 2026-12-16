// The whales' story: clicking either humpback in the Atlantic opens this window.
//
// The whales swim off Massachusetts, and the trade they stand for was one of the
// Revolution's biggest prizes for the British and one of its biggest losses for
// the Patriots. The window carries the owner's picture of whaleboats at sea.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import whalingData from './legacy/whaling.json'
import './storyPopup.css'

export default function WhalingInfo() {
  const open = useUiStore((s) => s.whalingOpen)
  const close = useUiStore((s) => s.closeWhaling)
  if (!open) return null
  return (
    <StoryPopup
      title={whalingData.title}
      image={whalingData.image}
      imageAlt={whalingData.imageAlt}
      caption={whalingData.caption}
      intro={whalingData.intro}
      imageSize="small"
      sections={whalingData.sections.flatMap((s) => [
        { heading: s.heading, text: '' },
        ...s.points.map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
