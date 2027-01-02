// The grain crop in Delaware opens this window: the colony's farms, mills and trade,
// and what the war did to them in 1776.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import delawareData from './legacy/delawareEconomy.json'
import './storyPopup.css'

export default function DelawareEconomyInfo() {
  const open = useUiStore((s) => s.delawareEconomyOpen)
  const close = useUiStore((s) => s.closeDelawareEconomy)
  if (!open) return null
  const sections = delawareData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={delawareData.title}
      image={delawareData.image}
      imageAlt={delawareData.imageAlt}
      intro={delawareData.intro}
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
