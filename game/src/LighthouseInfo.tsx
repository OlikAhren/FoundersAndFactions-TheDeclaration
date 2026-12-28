// The lighthouse's story: clicking the light on the coast opens this window.
//
// In 1776 there were only twelve colonial lighthouses on the Atlantic coast, and every one of
// them was a target, because a lit beacon guided British warships straight into the harbours
// the Patriots were trying to hold. The window carries the owner's picture of the light.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import lighthouseData from './legacy/lighthouses.json'
import './storyPopup.css'

export default function LighthouseInfo() {
  const open = useUiStore((s) => s.lighthouseOpen)
  const close = useUiStore((s) => s.closeLighthouse)
  if (!open) return null
  return (
    <StoryPopup
      title={lighthouseData.title}
      image={lighthouseData.image}
      imageAlt={lighthouseData.imageAlt}
      intro={lighthouseData.intro}
      sections={lighthouseData.sections.flatMap((s) => [
        { heading: s.heading, text: '' },
        ...s.points.map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
