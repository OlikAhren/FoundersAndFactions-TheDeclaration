// The Native American tribes' story: clicking the "Native American Reserve" lettering, the
// tribal banner beside it, or any of the teepees opens this window.
//
// The nations east of the Mississippi were Britain's neighbours and, for the most part, its
// enemies neither of those things: they wanted the war to leave them alone. The window carries
// the owner's picture of a treaty council.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import nativeTribesData from './legacy/nativeTribes.json'
import './storyPopup.css'

export default function NativeTribesInfo() {
  const open = useUiStore((s) => s.nativeTribesOpen)
  const close = useUiStore((s) => s.closeNativeTribes)
  if (!open) return null
  const sections = nativeTribesData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={nativeTribesData.title}
      image={nativeTribesData.image}
      imageAlt={nativeTribesData.imageAlt}
      intro={nativeTribesData.intro}
      sections={sections.flatMap((s) => [
        { heading: s.heading ?? '', text: s.text ?? '' },
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      imageSize="small"
      onClose={close}
    />
  )
}
