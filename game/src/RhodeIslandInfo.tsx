// Rhode Island's economy: clicking the rum barrels at the south tip of the colony, the
// pirate ship below the fishing boats, or either of those boats opens this window.
//
// The barrels stand for the colony's trade: rum, molasses and the privateers that carried
// them. The window carries the owner's picture of a colonial port town.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import rhodeIslandData from './legacy/rhodeIsland.json'
import './storyPopup.css'

export default function RhodeIslandInfo() {
  const open = useUiStore((s) => s.rhodeIslandOpen)
  const close = useUiStore((s) => s.closeRhodeIsland)
  if (!open) return null
  const sections = rhodeIslandData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={rhodeIslandData.title}
      image={rhodeIslandData.image}
      imageAlt={rhodeIslandData.imageAlt}
      intro={rhodeIslandData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading ? [{ heading: s.heading, text: s.text ?? '' }] : []),
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
