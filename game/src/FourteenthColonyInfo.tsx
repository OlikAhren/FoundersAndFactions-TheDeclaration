// The northern territories' story: clicking the British flag at the northern outpost, the
// fort beside it, or the "BRITISH TERRITORY" lettering north of the Maine purple opens
// this window.
//
// These lands stayed loyal to Britain, and some historians call Nova Scotia the "14th
// Colony". The window carries the owner's painting of the Death of General Warren at
// Bunker's Hill, the Patriots' side of the war the north sat out of.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import fourteenthColonyData from './legacy/fourteenthColony.json'
import './storyPopup.css'

type Point = { text: string; subs?: string[] }
type Section = {
  heading?: string
  text?: string
  points?: Array<string | Point>
  /** True when the section runs straight on from the one above it, with no dotted rule
      between them. */
  noDivider?: boolean
}

export default function FourteenthColonyInfo() {
  const open = useUiStore((s) => s.fourteenthColonyOpen)
  const close = useUiStore((s) => s.closeFourteenthColony)
  if (!open) return null
  const sections = fourteenthColonyData.sections as Section[]
  return (
    <StoryPopup
      title={fourteenthColonyData.title}
      image={fourteenthColonyData.image}
      imageAlt={fourteenthColonyData.imageAlt}
      intro={fourteenthColonyData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading || s.text
          ? [{ heading: s.heading, text: s.heading ? s.text : s.text, noDivider: s.noDivider }].filter((x) => x.heading || x.text)
          : []),
        ...(s.points ?? []).map((p) =>
          typeof p === 'string'
            ? { text: p, bullet: true }
            : { text: p.text, bullet: true, more: p.subs?.join(' ') },
        ),
      ])}
      onClose={close}
    />
  )
}
