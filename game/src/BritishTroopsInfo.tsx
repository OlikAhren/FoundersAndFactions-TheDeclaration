// The British troops' story: clicking the line of redcoats standing in Massachusetts opens
// this window.
//
// The line is the British garrison in Boston, and the window carries Paul Revere's engraving
// of the Boston Massacre - the affair that made the quarrel between Britain and her
// colonies turn to blood.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import britishTroopsData from './legacy/britishTroops.json'
import './storyPopup.css'

export default function BritishTroopsInfo() {
  const open = useUiStore((s) => s.britishTroopsOpen)
  const close = useUiStore((s) => s.closeBritishTroops)
  if (!open) return null
  return (
    <StoryPopup
      title={britishTroopsData.title}
      image={britishTroopsData.image}
      imageAlt={britishTroopsData.imageAlt}
      sections={britishTroopsData.sections.flatMap((s) => {
        const out = []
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
