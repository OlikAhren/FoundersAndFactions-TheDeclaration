// The Great Lakes' story: clicking any of the lakes opens this window.
//
// The lakes were Britain's rear guard and supply line, not a battleground: the big naval
// action of that northern theatre happened next door on Lake Champlain. The window carries
// the owner's picture of Niagara Falls.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import greatLakesData from './legacy/greatLakes.json'
import './storyPopup.css'

export default function GreatLakesInfo() {
  const open = useUiStore((s) => s.greatLakesOpen)
  const close = useUiStore((s) => s.closeGreatLakes)
  if (!open) return null
  const sections = greatLakesData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={greatLakesData.title}
      image={greatLakesData.image}
      imageAlt={greatLakesData.imageAlt}
      intro={greatLakesData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading ? [{ heading: s.heading, text: s.text ?? '' }] : []),
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
