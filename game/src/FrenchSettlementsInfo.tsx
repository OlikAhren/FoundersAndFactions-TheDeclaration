// The northern French-Canadian settlements' story: clicking the "French Settlements"
// lettering, the French flag beside it, or any of the little log cabins opens this window.
//
// The settlements north of the colonies were the Province of Quebec in 1776: French-speaking,
// Catholic, and only just handed over by France to Britain, which had invaded them and failed.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import frenchSettlementsData from './legacy/frenchSettlements.json'
import './storyPopup.css'

export default function FrenchSettlementsInfo() {
  const open = useUiStore((s) => s.frenchSettlementsOpen)
  const close = useUiStore((s) => s.closeFrenchSettlements)
  if (!open) return null
  return (
    <StoryPopup
      title={frenchSettlementsData.title}
      image={frenchSettlementsData.image}
      imageAlt={frenchSettlementsData.imageAlt}
      intro={frenchSettlementsData.intro}
      sections={frenchSettlementsData.sections.flatMap((s) => [
        { heading: s.heading, text: s.text },
        ...s.points.map((text) => ({ text, bullet: true })),
      ])}
      imageSize="small"
      onClose={close}
    />
  )
}
