// Connecticut's economy: clicking the ironworks just below the Connecticut lettering opens
// this window.
//
// The foundry is the colony's other half: the iron from Salisbury that cast the Continental
// Army's cannon, beside the farms and ships that fed it. The window carries the owner's
// picture of a colonial iron foundry.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import connecticutData from './legacy/connecticut.json'
import './storyPopup.css'

export default function ConnecticutInfo() {
  const open = useUiStore((s) => s.connecticutOpen)
  const close = useUiStore((s) => s.closeConnecticut)
  if (!open) return null
  const sections = connecticutData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={connecticutData.title}
      image={connecticutData.image}
      imageAlt={connecticutData.imageAlt}
      intro={connecticutData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading ? [{ heading: s.heading, text: s.text ?? '' }] : []),
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
