// The tobacco crop in Maryland opens this window: the colony's plantations, ironworks
// and trade, and what the war did to them in 1776.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import marylandData from './legacy/marylandEconomy.json'
import './storyPopup.css'

export default function MarylandEconomyInfo() {
  const open = useUiStore((s) => s.marylandEconomyOpen)
  const close = useUiStore((s) => s.closeMarylandEconomy)
  if (!open) return null
  const sections = marylandData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={marylandData.title}
      image={marylandData.image}
      imageAlt={marylandData.imageAlt}
      intro={marylandData.intro}
      sections={sections.flatMap((s) => {
        const out: Array<{ heading?: string; text?: string; bullet?: boolean }> = []
        if (s.heading) out.push({ heading: s.heading })
        if (s.text) out.push({ text: s.text })
        for (const point of s.points ?? []) out.push({ text: point, bullet: true })
        return out
      })}
      onClose={close}
    />
  )
}
