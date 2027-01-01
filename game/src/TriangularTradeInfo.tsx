// The triangular trade's story: clicking the boat moored at any of the docks on this map
// opens this window.
//
// The boat at the Rhode Island, Delaware, North Carolina and South Carolina docks is the
// same kind of vessel: a coaster of the middle leg of the trade, and the picture is an
// old engraved map of the triangle itself.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import triangularTradeData from './legacy/triangularTrade.json'
import './storyPopup.css'

export default function TriangularTradeInfo() {
  const open = useUiStore((s) => s.triangularTradeOpen)
  const close = useUiStore((s) => s.closeTriangularTrade)
  if (!open) return null
  const sections = triangularTradeData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
    table?: { head: string[]; rows: string[][] }
  }>
  return (
    <StoryPopup
      title={triangularTradeData.title}
      image={triangularTradeData.image}
      imageAlt={triangularTradeData.imageAlt}
      intro={triangularTradeData.intro}
      sections={sections.flatMap((s) => {
        const out: Array<{ heading?: string; text?: string; bullet?: boolean; table?: { head: string[]; rows: string[][] } }> = []
        if (s.heading) out.push({ heading: s.heading, text: s.text ?? '' })
        else if (s.text) out.push({ text: s.text })
        for (const point of s.points ?? []) out.push({ text: point, bullet: true })
        if (s.table) out.push({ table: s.table })
        return out
      })}
      onClose={close}
    />
  )
}
