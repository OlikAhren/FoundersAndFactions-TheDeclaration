// A window over the map that tells the story behind something on it.
//
// Each piece of the map that has a story behind it opens one of these: the hurricane in the
// Gulf, the burning sloop off Rhode Island. The window carries a picture of the event and
// the history, and closes on the button or on a click outside it.
export type StorySection = { heading?: string; text: string; bullet?: boolean }

export default function StoryPopup({
  title,
  image,
  imageAlt,
  caption,
  intro,
  sections,
  bullets,
  imageSize,
  onClose,
}: {
  title: string
  /** The picture's file name, in the site's public folder. */
  image: string
  imageAlt: string
  caption?: string
  /** The opening paragraphs. */
  intro?: string | string[]
  sections: StorySection[]
  /** True when the sections are a plain list of points rather than named passages. */
  bullets?: boolean
  /** 'small' takes a little off the picture's width. */
  imageSize?: 'normal' | 'small'
  onClose: () => void
}) {
  return (
    <div className="sp-scrim" onClick={onClose}>
      <div className="sp-window" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className="sp-close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <h2 className="sp-title">{title}</h2>
        <figure className="sp-figure">
          <img
            className={'sp-image' + (imageSize === 'small' ? ' sp-image-small' : '')}
            src={import.meta.env.BASE_URL + image}
            alt={imageAlt}
          />
          {caption && <figcaption className="sp-caption">{caption}</figcaption>}
        </figure>
        {intro &&
          (Array.isArray(intro) ? intro : [intro]).map((para, i) => (
            <p key={i} className="sp-intro">
              {para}
            </p>
          ))}
        <ul className={'sp-sections' + (bullets ? ' sp-bullet' : '')}>
          {sections.map((s, i) => (
            <li
              key={i}
              className={
                'sp-section' +
                (s.heading ? ' sp-section-head' : '') +
                (s.bullet || bullets ? ' sp-item-bullet' : '')
              }
            >
              {s.heading && <h3 className="sp-section-heading">{s.heading}</h3>}
              {s.text && <p className="sp-section-text">{s.text}</p>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
