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
    points?: string[]
  }>
  return (
    <StoryPopup
      title={committeeOfFiveData.title}
      image={committeeOfFiveData.image}
      imageAlt={committeeOfFiveData.imageAlt}
      intro={committeeOfFiveData.intro}
      sections={sections.flatMap((s) => {
        const out: Array<{ heading?: string; text?: string; bullet?: boolean }> = []
        if (s.heading) out.push({ heading: s.heading, text: s.text ?? '' })
        else if (s.text) out.push({ text: s.text })
        for (const point of s.points ?? []) out.push({ text: point, bullet: true })
        return out
      })}
      onClose={close}
    />
  )
}
