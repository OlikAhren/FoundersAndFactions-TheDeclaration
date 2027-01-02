// A window over the map that tells the story behind something on it.
//
// Each piece of the map that has a story behind it opens one of these: the hurricane in the
// Gulf, the burning sloop off Rhode Island. The window carries a picture of the event and
// the history, closes on the button or on a click outside it, and can be read aloud.
import { useState } from 'react'
import { speak, stopSpeaking } from './speech'
import './storyPopup.css'

export type StoryTable = {
  /** The column titles. */
  head: string[]
  /** Each row: one string per column. */
  rows: string[][]
}

export type StorySection = {
  heading?: string
  /** The point's words. A section may be a heading on its own, with its points after it. */
  text?: string
  bullet?: boolean
  /** True when the words are a quotation, and are set in italics. */
  italic?: boolean
  /** A second paragraph, belonging to the same point. */
  more?: string
  /** A table of columns and rows, for a passage that sets things out side by side. */
  table?: StoryTable
}

export default function StoryPopup({
  title,
  image,
  imageAlt,
  caption,
  intro,
  sections,
  bullets,
  imageSize,
  boldPlay,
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
  /** 'small' takes a little off the picture's width; 'tiny' takes a lot off. */
  imageSize?: 'normal' | 'small' | 'tiny'
  /** True when the Play Audio button's words are set in bold. */
  boldPlay?: boolean
  onClose: () => void
}) {
  // True while the story is being read aloud.
  const [reading, setReading] = useState(false)
  const paragraphs = intro ? (Array.isArray(intro) ? intro : [intro]) : []
  // Everything the window says, in the order it says it.
  const spoken = [
    title.replace(/\s*\n\s*/g, ' '),
    ...paragraphs,
    ...sections.flatMap((s) => [
      s.heading ?? '',
      s.text,
      s.more ?? '',
      ...(s.table ? [...s.table.head, ...s.table.rows.flat()] : []),
    ]),
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="sp-scrim" onClick={onClose}>
      <div className="sp-window" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className="sp-close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <h2 className="sp-title">{title}</h2>
        <figure className="sp-figure">
          <img
            className={'sp-image' + (imageSize === 'small' ? ' sp-image-small' : imageSize === 'tiny' ? ' sp-image-tiny' : '')}
            src={import.meta.env.BASE_URL + image}
            alt={imageAlt}
          />
          {caption && <figcaption className="sp-caption">{caption}</figcaption>}
        </figure>
        <div className="sp-actions">
          <button
            type="button"
            className={'sp-play' + (boldPlay ? ' sp-play-bold' : '')}
            onClick={() => {
              if (reading) {
                stopSpeaking()
                setReading(false)
              } else {
                setReading(speak(spoken, 1, () => setReading(false)))
              }
            }}
            aria-label={reading ? `Stop reading ${title} aloud` : `Read ${title} aloud`}
          >
            {reading ? 'Stop Audio' : 'Play Audio'}
          </button>
        </div>
        {paragraphs.map((para, i) => (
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
              {s.text && <p className={'sp-section-text' + (s.italic ? ' sp-quote' : '')}>{s.text}</p>}
              {s.more && <p className="sp-section-text sp-section-more">{s.more}</p>}
              {s.table && (
                <div className="sp-table-wrap">
                  <table className="sp-table">
                    <thead>
                      <tr>
                        {s.table.head.map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {s.table.rows.map((row, ri) => (
                        <tr key={ri}>
                          {row.map((cell, ci) => (
                            <td key={ci}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
