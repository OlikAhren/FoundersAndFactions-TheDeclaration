// The hurricane's story: clicking the storm over the Gulf opens this window.
//
// The storm is one of the few things on the map that a player can touch, and it is the one
// that best shows how the Gulf decided the war: four hurricanes that changed the course of
// the Revolution. The window carries the old engraving of a ship foundering in the swell.
import { useUiStore } from './uiStore'
import hurricaneData from './legacy/hurricanes.json'
import './hurricaneInfo.css'

const storms = hurricaneData.storms

export default function HurricaneInfo() {
  const open = useUiStore((s) => s.hurricaneOpen)
  const close = useUiStore((s) => s.closeHurricane)
  if (!open) return null
  return (
    <div className="hi-scrim" onClick={close}>
      <div className="hi-window" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={hurricaneData.title}>
        <button type="button" className="hi-close" onClick={close} aria-label="Close">
          ×
        </button>
        <h2 className="hi-title">{hurricaneData.title}</h2>
        <figure className="hi-figure">
          <img
            className="hi-image"
            src={import.meta.env.BASE_URL + 'hurricane-1780.jpg'}
            alt="An engraving of a ship foundering in a great storm at sea"
          />
          <figcaption className="hi-caption">A ship in the Gulf, in the teeth of a hurricane</figcaption>
        </figure>
        <ul className="hi-storms">
          {storms.map((s) => (
            <li key={s.name} className="hi-storm">
              <h3 className="hi-storm-name">
                {s.name} <span className="hi-storm-date">({s.date})</span>
              </h3>
              <p className="hi-storm-text">{s.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
