// The story of the post riders: clicking any of the mounted riders on the map opens this
// window.
//
// The picture is the owner's own stamp, with a post rider galloping past the town.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import postRidersData from './legacy/postRiders.json'
import './storyPopup.css'

export default function PostalRidersInfo() {
  const open = useUiStore((s) => s.postRidersOpen)
  const close = useUiStore((s) => s.closePostRiders)
  if (!open) return null
  const sections = postRidersData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
    table?: { head: string[]; rows: string[][] }
  }>
  return (
    <StoryPopup
      title={postRidersData.title}
      image={postRidersData.image}
      imageAlt={postRidersData.imageAlt}
      intro={postRidersData.intro}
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
