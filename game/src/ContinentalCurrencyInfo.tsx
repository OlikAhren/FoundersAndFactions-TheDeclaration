// The story of the Continental currency: clicking the Committee of Five's funds in the top
// bar opens this window.
import { useUiStore } from './uiStore'
import StoryPopup from './StoryPopup'
import currencyData from './legacy/continentalCurrency.json'
import './storyPopup.css'

export default function ContinentalCurrencyInfo() {
  const open = useUiStore((s) => s.continentalCurrencyOpen)
  const close = useUiStore((s) => s.closeContinentalCurrency)
  if (!open) return null
  const sections = currencyData.sections as Array<{
    heading?: string
    text?: string
    more?: string
    points?: string[]
  }>
  return (
    <StoryPopup
      title={currencyData.title}
      image={currencyData.image}
      imageAlt={currencyData.imageAlt}
      intro={currencyData.intro}
      sections={sections.flatMap((s) => {
        const out: Array<{ heading?: string; text?: string; more?: string; bullet?: boolean }> = []
        if (s.heading) out.push({ heading: s.heading, text: s.text ?? '' })
        else if (s.text) out.push({ text: s.text })
        if (s.more) out.push({ more: s.more })
        for (const point of s.points ?? []) out.push({ text: point, bullet: true })
        return out
      })}
      onClose={close}
    />
  )
}
