// British port tax collection: clicking the redcoat sentry standing beside a dock opens
// this window.
//
// The redcoats by the wharves were the tax collectors' guards, and the picture is a British
// port with its custom house, its ships and its soldiers on the quay.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import portTaxData from './legacy/britishPortTax.json'
import './storyPopup.css'

export default function BritishPortTaxInfo() {
  const open = useUiStore((s) => s.britishPortTaxOpen)
  const close = useUiStore((s) => s.closeBritishPortTax)
  if (!open) return null
  const sections = portTaxData.sections as Array<{
    heading?: string
    text?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={portTaxData.title}
      image={portTaxData.image}
      imageAlt={portTaxData.imageAlt}
      intro={portTaxData.intro}
      sections={sections.flatMap((s) => [
        ...(s.heading ? [{ heading: s.heading, text: s.text ?? '' }] : []),
        ...(s.points ?? []).map((text) => ({ text, bullet: true })),
      ])}
      onClose={close}
    />
  )
}
