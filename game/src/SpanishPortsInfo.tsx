// The story of the Spanish ports: clicking the settlement's dock on the Gulf coast, or the
// ship moored just beyond it, opens this window.
//
// The picture is the owner's own painting of a Spanish settlement on the river.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import spanishPortsData from './legacy/spanishPorts.json'
import './storyPopup.css'

export default function SpanishPortsInfo() {
  const open = useUiStore((s) => s.spanishPortsOpen)
  const close = useUiStore((s) => s.closeSpanishPorts)
  if (!open) return null
  const sections = spanishPortsData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
    table?: { head: string[]; rows: string[][] }
  }>
  return (
    <StoryPopup
      title={spanishPortsData.title}
      image={spanishPortsData.image}
      imageAlt={spanishPortsData.imageAlt}
      intro={spanishPortsData.intro}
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
