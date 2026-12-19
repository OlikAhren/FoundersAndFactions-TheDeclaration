// The words on the Gulf coast, the two flags beside them and the cabins next to them
// open this window: the French and Spanish settlements of 1776.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import settlementsData from './legacy/settlements.json'
import './storyPopup.css'

export default function SettlementsInfo() {
  const open = useUiStore((s) => s.settlementsOpen)
  const close = useUiStore((s) => s.closeSettlements)
  if (!open) return null
  return (
    <StoryPopup
      title={settlementsData.title}
      image={settlementsData.image}
      imageAlt={settlementsData.imageAlt}
      intro={settlementsData.intro}
      sections={settlementsData.sections}
      onClose={close}
    />
  )
}
