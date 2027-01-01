// The Committee of Five's story: clicking the Committee's carriage and buggy on the map
// opens this window, wherever the Committee happens to be.
//
// The picture is the owner's own painting of the five men around the table with the draft
// of the Declaration in front of them.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import committeeOfFiveData from './legacy/committeeOfFive.json'
import './storyPopup.css'

export default function CommitteeOfFiveInfo() {
  const open = useUiStore((s) => s.committeeOfFiveOpen)
  const close = useUiStore((s) => s.closeCommitteeOfFive)
  if (!open) return null
  const sections = committeeOfFiveData.sections as Array<{
    heading?: string
    text?: string
    points?: (string | { text: string; bullet?: boolean; italic?: boolean })[]
  }>
  return (
    <StoryPopup
      title={committeeOfFiveData.title}
      image={committeeOfFiveData.image}
      imageAlt={committeeOfFiveData.imageAlt}
      intro={committeeOfFiveData.intro}
      sections={sections.flatMap((s) => {
        const out: Array<{ heading?: string; text?: string; bullet?: boolean; italic?: boolean }> = []
        if (s.heading) out.push({ heading: s.heading, text: s.text ?? '' })
        else if (s.text) out.push({ text: s.text })
        for (const point of s.points ?? []) {
          // A point is usually a bullet; a quotation or a plain paragraph is written out
          // in full, so that it can carry no bullet and be set in italics.
          if (typeof point === 'string') out.push({ text: point, bullet: true })
          else out.push({ text: point.text, bullet: point.bullet !== false, italic: point.italic })
        }
        return out
      })}
      onClose={close}
    />
  )
}
