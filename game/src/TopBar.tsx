// The fixed top bar: the game's name, the difficulty in force, the calendar, the Committee of
// Five's purse and the colonies' support, plus the hamburger menu that holds everything else.
// It sits over the map, so the collapsed form stays small: on a phone the labels drop away and
// only the numbers and their bars are left.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  TOTAL_COLONIES,
  greenColonyCount,
  timelineProgress,
  useGameState,
  type DifficultyKey,
  type LedgerEntry,
} from './gameState'
import { useGameStore } from './gameStore'
import { setMusicVolume as applyMusicVolume } from './music'
import { useUiStore, MIN_NOTICE_SECONDS, MAX_NOTICE_SECONDS } from './uiStore'
import { HALL_LINES, pickOne } from './jokes'
import { speak, speakVoiceSample, stopSpeaking, useVoiceOptions } from './speech'
import './topbar.css'

/** Draws the Grand Union flag of 1775 on a canvas: thirteen stripes and the Union in the canton. */
function GrandUnionFlag({ width = 260 }: { width?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const g = c.getContext('2d')
    if (!g) return
    const W = c.width, H = c.height
    g.fillStyle = '#f4f1e8'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#c8202c'
    for (let i = 0; i < 13; i += 2) g.fillRect(0, Math.round((i * H) / 13), W, Math.ceil(H / 13) + 1)
    // The Union of 1707, drawn small in the canton.
    const cw = Math.round(W * 0.49), ch = Math.round(H * 0.5)
    g.save()
    g.beginPath()
    g.rect(0, 0, cw, ch)
    g.clip()
    g.fillStyle = '#f4f1e8'
    g.fillRect(0, 0, cw, ch)
    g.strokeStyle = '#1b2f6e'
    g.lineWidth = ch * 0.24
    g.beginPath()
    g.moveTo(0, 0); g.lineTo(cw, ch)
    g.moveTo(cw, 0); g.lineTo(0, ch)
    g.stroke()
    g.fillStyle = '#c8202c'
    g.fillRect(cw / 2 - ch * 0.11, 0, ch * 0.22, ch)
    g.fillRect(0, ch / 2 - ch * 0.11, cw, ch * 0.22)
    g.restore()
    // The owner's own artwork of the Grand Union flag replaces the drawing once it loads.
    const img = new Image()
    img.onload = () => {
      g.clearRect(0, 0, W, H)
      g.drawImage(img, 0, 0, W, H)
    }
    img.src = import.meta.env.BASE_URL + 'flags/grandunion1776.gif'
  }, [])
  return <canvas ref={ref} width={260} height={160} className="tb-flag" style={{ width }} />
}

const FLAG_TITLE = 'FLAGS OF THE AMERICAN REVOLUTION:'

/**
 * Each flag in the sheet: its name, the paragraph that opens it, and its own points.
 * More flags are added here as they are written.
 */
const FLAG_FLAGS: {
  heading: string
  text: string
  sections: { heading: string; bullets: string[] }[]
}[] = [
  {
  heading: 'THE GRAND UNION FLAG:',
  text:
    'Also known as the Continental Colors or the Cambridge Flag, the Grand Union Flag is widely ' +
    'considered the first national flag of the United States. Flown from late 1775 until June 1777, ' +
    'it served as the de facto banner of the United Colonies and the early United States during the ' +
    'first years of the American Revolutionary War.',
  sections: [
  {
    heading: 'Design and Symbolism',
    bullets: [
      '13 Alternating Stripes. The field consists of seven red and six white horizontal stripes representing the unity of the 13 original American colonies.',
      'British Union Jack Canton. The upper left corner features the 1707 British Union Flag. This signified that the colonies still held allegiance to the British Crown while demanding their rights and self-governance.',
      'Easy Construction. In practice, early colonial forces easily created the flag by sewing six white cloth strips onto existing British Red Ensign maritime flags.',
    ],
  },
  {
    heading: 'Key Historical Milestones',
    bullets: [
      'First Naval Hoisting (December 3, 1775). Continental Navy Lieutenant John Paul Jones raised the flag aboard the warship Alfred in Philadelphia, the first naval ensign of the American fleet.',
      "Washington's Army (January 1, 1776). General George Washington raised the flag at Prospect Hill near his headquarters in Cambridge, Massachusetts.",
      'Replacement (June 14, 1777). Following the Declaration of Independence, the Second Continental Congress passed the Flag Act of 1777, replacing the British canton with a blue field containing 13 white stars.',
    ],
  },
  ],
  },
]

/**
 * Everything the flags sheet says, in the order it says it, for reading aloud.
 */
const FLAG_SPOKEN = [FLAG_TITLE]
  .concat(
    FLAG_FLAGS.flatMap((flag) => [
      flag.heading,
      flag.text,
      ...flag.sections.flatMap((s) => [s.heading, ...s.bullets]),
    ]),
  )
  .join(' ')

/**
 * Scales the font size of each line so that they all end up the same width. In "match" mode
 * the widest line of the group sets the measure; in "fill" mode the lines are stretched to
 * the width of the column they sit in, up to a ceiling on the font size.
 */
function useEqualWidths(
  refs: Array<{ current: HTMLElement | null }>,
  dep: unknown,
  options?: { mode?: 'match' | 'fill'; maxFontSize?: number; shrinkBy?: number; enabled?: boolean },
) {
  useLayoutEffect(() => {
    const els = refs.map((r) => r.current).filter((el): el is HTMLElement => !!el)
    if (els.length === 0) return

    const measure = (el: HTMLElement) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getBoundingClientRect().width
    }

    const fit = () => {
      // Clear any earlier scaling, then measure the natural widths.
      for (const el of els) el.style.fontSize = ''
      if (options?.enabled === false) return
      const base = els.map((el) => parseFloat(getComputedStyle(el).fontSize))
      const natural = els.map(measure)

      let target: number
      if (options?.mode === 'fill') {
        // The full width of the column the lines share.
        const column = els[0].parentElement
        target = column ? column.clientWidth - 1 : Math.max(...natural)
      } else {
        target = Math.max(...natural)
      }
      if (!target) return

      els.forEach((el, i) => {
        if (!natural[i]) return
        let size = base[i] * (target / natural[i])
        if (options?.maxFontSize) size = Math.min(size, options.maxFontSize)
        el.style.fontSize = `${size}px`
        // Letter-spacing is fixed, so measure once more and correct.
        const width = measure(el)
        if (width > 0) {
          const corrected = size * (target / width)
          size = options?.maxFontSize ? Math.min(corrected, options.maxFontSize) : corrected
        }
        // A last nudge down for lines that should sit a little smaller.
        if (options?.shrinkBy) size = Math.max(8, size - options.shrinkBy)
        el.style.fontSize = `${size}px`
      })
    }

    fit()
    window.addEventListener('resize', fit)
    // The measure changes once the web fonts land, so fit again when they arrive.
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
    if (fonts) {
      fonts.addEventListener('loadingdone', fit)
      if (fonts.ready) fonts.ready.then(fit).catch(() => undefined)
    }
    return () => {
      window.removeEventListener('resize', fit)
      fonts?.removeEventListener('loadingdone', fit)
    }
  }, [refs, dep, options?.mode, options?.maxFontSize, options?.enabled])
}

/** One row in the Hall of Fame, all on a single line. */
function LedgerRow({ entry }: { entry: LedgerEntry }) {
  // The tier ("Hard") is stored for new records; older ones are matched by their label.
  const tier =
    entry.difficultyTier ??
    DIFFICULTY_ORDER.map((key) => DIFFICULTIES[key]).find((d) => d.label === entry.difficultyLabel)
      ?.tier ??
    ''
  const difficulty = tier ? `${entry.difficultyLabel} (${tier})` : entry.difficultyLabel
  return (
    <li className="tb-ledger-row">
      <span className="tb-ledger-name">{entry.name}</span>
      <span className="tb-ledger-dash">&mdash;</span>
      <span className="tb-ledger-diff">{difficulty}</span>
      <span className="tb-ledger-dot">&middot;</span>
      <span>
        {entry.greenColonies}/{TOTAL_COLONIES} Colonies
      </span>
      <span className="tb-ledger-dot">&middot;</span>
      <span>Finished: {entry.date}</span>
      <span className="tb-ledger-dot">&middot;</span>
      <span>${entry.personalFunds} Remaining</span>
    </li>
  )
}

/** A pair of buttons that step a number up and down, for the menu. */
function StepperRow({
  label,
  value,
  suffix,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  suffix: string
  min: number
  max: number
  onChange: (v: number) => void
}) {
  return (
    <div className="tb-stepper">
      <span className="tb-stepper-label">{label}</span>
      <button
        type="button"
        className="tb-stepper-btn"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={`Decrease ${label}`}
      >
        &minus;
      </button>
      <span className="tb-stepper-value">
        {value}
        {suffix}
      </span>
      <button
        type="button"
        className="tb-stepper-btn"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={`Increase ${label}`}
      >
        +
      </button>
    </div>
  )
}

/** A labelled checkbox with a parchment tick box, for the menu. */
function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="tb-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="tb-check-label">{label}</span>
    </label>
  )
}

/** A volume slider with a parchment track, and a box on the left to turn the sound off. */
/** A drop-down for choosing the voice that reads passages aloud. */
function VoiceRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { name: string; lang: string }[]
  onChange: (name: string) => void
}) {
  return (
    <div className="tb-voice">
      <span className="tb-volume-label">{label}</span>
      <select
        className="tb-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
      >
        <option value="">Automatic (prefers Google UK English Male)</option>
        {options.map((o) => (
          <option key={o.name} value={o.name}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  )
}

function VolumeRow({
  label,
  value,
  on,
  onChange,
  setOn,
}: {
  label: string
  value: number
  /** True when the sound is on; unticking the box turns it off. */
  on: boolean
  onChange: (v: number) => void
  setOn: (v: boolean) => void
}) {
  return (
    <div className={'tb-volume' + (on ? '' : ' tb-volume-muted')}>
      <input
        className="tb-mute"
        type="checkbox"
        checked={on}
        onChange={(e) => setOn(e.target.checked)}
        aria-label={`${label} on or off`}
        title={on ? `Turn ${label} off` : `Turn ${label} on`}
      />
      <span className="tb-volume-label">{label}</span>
      <input
        className="tb-slider"
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
      />
      <span className="tb-volume-value">{Math.round(value * 100)}</span>
    </div>
  )
}

export default function TopBar() {
  const difficulty = useGameState((s) => s.difficulty)
  const funds = useGameState((s) => s.funds)
  const currentDate = useGameState((s) => s.rideDate ?? s.currentDate)
  const ledger = useGameState((s) => s.ledger)
  const audio = useGameState((s) => s.audio)
  const setVoice = useGameState((s) => s.setVoice)
  const voiceOptions = useVoiceOptions()
  const setDifficulty = useGameState((s) => s.setDifficulty)
  const restart = useGameState((s) => s.restart)
  const refreshLedger = useGameState((s) => s.refreshLedger)
  const setMusicVolume = useGameState((s) => s.setMusicVolume)
  // The slider changes the game's setting and the playing music together.
  const changeMusicVolume = (v: number) => {
    setMusicVolume(v)
    applyMusicVolume(v)
  }
  const setSfxVolume = useGameState((s) => s.setSfxVolume)
  const setMusicOn = useGameState((s) => s.setMusicOn)
  const setSfxOn = useGameState((s) => s.setSfxOn)
  const colonyStats = useGameStore((s) => s.colonyStats)
  const currentColony = useGameStore((s) => s.currentColony)

  const [menuOpen, setMenuOpen] = useState(false)
  const [sheet, setSheet] = useState<'none' | 'hall'>('none')
  // True while the flags sheet is being read aloud.
  const [flagReading, setFlagReading] = useState(false)
  // The Grand Union flag sheet is shared with the map: clicking the flag on the map opens it.
  const flagSheetOpen = useUiStore((s) => s.flagSheetOpen)
  const autoHidePanel = useUiStore((s) => s.autoHidePanel)
  const mapClicks = useUiStore((s) => s.mapClicks)
  const setAutoHidePanel = useUiStore((s) => s.setAutoHidePanel)
  const historyMode = useUiStore((s) => s.historyMode)
  const setHistoryMode = useUiStore((s) => s.setHistoryMode)
  const noticeSeconds = useUiStore((s) => s.noticeSeconds)
  const setNoticeSeconds = useUiStore((s) => s.setNoticeSeconds)
  const openFlagSheet = useUiStore((s) => s.openFlagSheet)
  const closeFlagSheet = useUiStore((s) => s.closeFlagSheet)
  const [confirmRestart, setConfirmRestart] = useState(false)
  const [toast, setToast] = useState('')
  const [hallJoke, setHallJoke] = useState(HALL_LINES[0])

  // The title block and the address block: each set of lines is sized to a common measure.
  const headTitle = useRef<HTMLDivElement | null>(null)
  const headSub = useRef<HTMLDivElement | null>(null)
  const headTag = useRef<HTMLDivElement | null>(null)
  const idName = useRef<HTMLDivElement | null>(null)
  const idTitle = useRef<HTMLDivElement | null>(null)
  const idTag = useRef<HTMLDivElement | null>(null)
  const footLabel = useRef<HTMLDivElement | null>(null)
  const footLink = useRef<HTMLAnchorElement | null>(null)
  const credits = useRef<HTMLDivElement | null>(null)
  const hint = useRef<HTMLDivElement | null>(null)
  useEqualWidths([headTitle, headSub, headTag], menuOpen, { mode: 'fill' })
  // On the wide bars the franchise, the title and the tagline share one measure.
  const [wideBar, setWideBar] = useState(() => typeof window !== 'undefined' && window.innerWidth > 740)
  useEffect(() => {
    const onResize = () => setWideBar(window.innerWidth > 740)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  // The height of the screen the player can actually see. On a phone the page is taller
  // than the screen because the browser has bars of its own, so the menu is measured
  // against this and not against the page. The visual viewport is the part of the window
  // that is on the screen, and it changes when the browser's bars slide in and out.
  useEffect(() => {
    const setVisibleHeight = () => {
      const h = window.visualViewport?.height ?? window.innerHeight
      document.documentElement.style.setProperty('--app-visible-height', `${Math.round(h)}px`)
    }
    setVisibleHeight()
    window.addEventListener('resize', setVisibleHeight)
    window.visualViewport?.addEventListener('resize', setVisibleHeight)
    window.visualViewport?.addEventListener('scroll', setVisibleHeight)
    return () => {
      window.removeEventListener('resize', setVisibleHeight)
      window.visualViewport?.removeEventListener('resize', setVisibleHeight)
      window.visualViewport?.removeEventListener('scroll', setVisibleHeight)
    }
  }, [])
  useEqualWidths([idName, idTitle, idTag], menuOpen, { mode: 'fill', enabled: wideBar })
  useEqualWidths([footLabel], menuOpen, { mode: 'fill', maxFontSize: 21, shrinkBy: 4 })
  useEqualWidths([footLink], menuOpen, { mode: 'fill', maxFontSize: 21 })
  useEqualWidths([credits], menuOpen, { mode: 'fill', maxFontSize: 26, shrinkBy: 6 })
  useEqualWidths([hint], menuOpen, { mode: 'fill', maxFontSize: 26, shrinkBy: 10 })

  const green = greenColonyCount(colonyStats)
  const diff = DIFFICULTIES[difficulty]
  const datePct = Math.round(timelineProgress(currentDate) * 100)
  const supportPct = Math.round((green / TOTAL_COLONIES) * 100)
  // Where the Committee is working right now: the colony and its details.
  const here = colonyStats[currentColony]
  const hereSupport = here ? here.support : ([0, 0] as [number, number])
  const hereRiders = here ? here.riders : 0
  const hereSubsidy = here ? here.subsidy : 0

  // Close the menu when the sheet closes, and drop the confirmation after a moment.
  useEffect(() => {
    if (sheet === 'none') setMenuOpen(false)
  }, [sheet])
  // The reading stops when the flags sheet closes.
  useEffect(() => {
    if (!flagSheetOpen) {
      stopSpeaking()
      setFlagReading(false)
    }
  }, [flagSheetOpen])
  // The flag sheet opened from the map closes the menu too.
  useEffect(() => {
    if (flagSheetOpen) setMenuOpen(false)
  }, [flagSheetOpen])
  // A click on the map closes the menu, the way a click outside it does.
  useEffect(() => {
    if (mapClicks > 0) setMenuOpen(false)
  }, [mapClicks])
  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(id)
  }, [toast])

  const openHall = () => {
    refreshLedger()
    setHallJoke(pickOne(HALL_LINES))
    setSheet('hall')
  }

  const doRestart = () => {
    if (!confirmRestart) {
      setConfirmRestart(true)
      window.setTimeout(() => setConfirmRestart(false), 4000)
      return
    }
    restart()
    setConfirmRestart(false)
    setMenuOpen(false)
    // Start over properly: the map and the stats go back to their opening state, and the
    // page reloads so the waiting screen plays again before the game opens.
    window.location.reload()
  }

  /** Scroll the difficulty left or right through the four settings. */
  const scrollDifficulty = (step: number) => {
    const index = DIFFICULTY_ORDER.indexOf(difficulty)
    const next = DIFFICULTY_ORDER[(index + step + DIFFICULTY_ORDER.length) % DIFFICULTY_ORDER.length] as DifficultyKey
    setDifficulty(next)
  }

  return (
    <>
      <div className="tb-wrap">
        <div className="tb-bar" role="banner">
          <div className="tb-id">
            <picture className="tb-bar-logo">
              <source srcSet={import.meta.env.BASE_URL + 'constituting-america.webp'} type="image/webp" />
              <img
                src={import.meta.env.BASE_URL + 'constituting-america.png'}
                alt="Constituting America"
                width={300}
                height={266}
              />
            </picture>
            <div className="tb-id-text">
              <div className="tb-name" ref={idName}>Founders &amp; Factions</div>
              <div className="tb-title" ref={idTitle}>
                <span className="tb-part-inline">PART I:</span> The Declaration (1776)
              </div>
              <div className="tb-bar-tag" ref={idTag}>
                History wasn&rsquo;t written. It was negotiated.
              </div>
            </div>
          </div>

          <span className="tb-divider" aria-hidden />

          <div className="tb-stats">
            <div className="tb-stat tb-diff" title={`Difficulty: ${diff.label}`}>
              <span className="tb-label">Difficulty</span>
              <span className="tb-value tb-stack">
                <span className="tb-diff-name">{diff.label}</span>
                <span className="tb-diff-tier">({diff.tier})</span>
              </span>
            </div>

            <div className="tb-stat tb-here" title={`Current location: ${currentColony}`}>
              <span className="tb-label">Current Location:</span>
              <span className="tb-value tb-stack">
                <span className="tb-here-name">{currentColony}</span>
                <span className="tb-here-detail">
                  <span className="tb-here-long">
                    {hereSupport[0]}/{hereSupport[1]} Support &middot; {hereRiders} Riders &middot; $
                    {hereSubsidy}
                  </span>
                  <span className="tb-here-short">
                    {hereSupport[0]}/{hereSupport[1]} &middot; {hereRiders} &middot; ${hereSubsidy}
                  </span>
                </span>
              </span>
            </div>

            <div className="tb-stat tb-time" title="The calendar runs from June 7 to July 2, 1776">
              <span className="tb-label">Timeline</span>
              <span className="tb-value tb-date">{currentDate}</span>
              <span className="tb-track-wrap" aria-hidden>
                <span className="tb-track-ends">
                  <span className="tb-track-end">June 7th</span>
                  <span className="tb-track-end">July 2nd</span>
                </span>
                <span className="tb-track tb-track-wide">
                  <span className="tb-fill" style={{ width: `${datePct}%` }} />
                </span>
              </span>
            </div>

            <div className="tb-stat tb-funds" title="The Committee of Five's funds">
              <span className="tb-label">Committee of Five Funds</span>
              <span className="tb-value tb-money">${funds}</span>
            </div>

            <div className="tb-stat tb-support" title="Colonies supporting independence">
              <span className="tb-label">Colonial Support</span>
              <span className="tb-value">
                {green}/{TOTAL_COLONIES}
                <span className="tb-word">Colonies</span>
              </span>
              <span className="tb-track tb-track-green" aria-hidden>
                <span className="tb-fill tb-fill-green" style={{ width: `${supportPct}%` }} />
              </span>
            </div>
          </div>

          <span className="tb-divider tb-divider-end" aria-hidden />

          <button
            type="button"
            className="tb-burger"
            aria-label="Menu"
            aria-expanded={menuOpen}
            onClick={() => {
              setMenuOpen((v) => !v)
              setConfirmRestart(false)
            }}
          >
            <span />
            <span />
            <span />
          </button>
        </div>

        {menuOpen && (
          <div className="tb-menu" role="menu">
            <div className="tb-menu-head">
              <button
                type="button"
                className="tb-menu-flag"
                title="About the Grand Union Flag"
                onClick={() => openFlagSheet()}
              >
                <GrandUnionFlag width={112} />
              </button>
              <div className="tb-menu-head-text">
                <div className="tb-menu-title" ref={headTitle}>Founders &amp; Factions</div>
                <div className="tb-menu-part">PART I</div>
                <div className="tb-menu-sub" ref={headSub}>The Declaration (1776)</div>
                <div className="tb-menu-tag" ref={headTag}>History wasn&rsquo;t written. It was negotiated.</div>
              </div>
            </div>

            <div className="tb-menu-section">
              <div className="tb-menu-label">Difficulty</div>
              <div className="tb-diff-scroll">
                <button
                  type="button"
                  className="tb-scroll-btn"
                  aria-label="Easier difficulty"
                  onClick={() => scrollDifficulty(-1)}
                >
                  &#8249;
                </button>
                <div className="tb-diff-now">
                  <span className="tb-diff-now-tier">{diff.tier}</span>
                  <span className="tb-diff-now-label">{diff.label}</span>
                  <span className="tb-diff-now-count">
                    {diff.requiredGreenColonies} / {TOTAL_COLONIES} colonies
                  </span>
                </div>
                <button
                  type="button"
                  className="tb-scroll-btn"
                  aria-label="Harder difficulty"
                  onClick={() => scrollDifficulty(1)}
                >
                  &#8250;
                </button>
              </div>
            </div>

            <div className="tb-menu-section">
              <button type="button" className="tb-menu-btn tb-menu-btn-big tb-menu-btn-warn" onClick={doRestart}>
                {confirmRestart ? 'Tap again to restart' : 'Restart Game'}
              </button>
              <button type="button" className="tb-menu-btn tb-menu-btn-center" onClick={openHall}>
                Hall of Fame
              </button>
            </div>

            <div className="tb-menu-section tb-menu-section-plain">
              <div className="tb-menu-label">Panels &amp; Notifications</div>
              <CheckRow
                label="Auto-Hide Delegate Info Panel (Phones)"
                checked={autoHidePanel}
                onChange={setAutoHidePanel}
              />
              <CheckRow
                label="History Mode (Require Player to Read Delegate Info)"
                checked={historyMode}
                onChange={setHistoryMode}
              />
              <StepperRow
                label="Pop-Up Notification Display Time:"
                value={noticeSeconds}
                suffix=" seconds"
                min={MIN_NOTICE_SECONDS}
                max={MAX_NOTICE_SECONDS}
                onChange={setNoticeSeconds}
              />
            </div>

            <div className="tb-menu-section">
              <div className="tb-menu-label">Sound</div>
              <VolumeRow
                label="Music"
                value={audio.music}
                on={audio.musicOn}
                onChange={changeMusicVolume}
                setOn={setMusicOn}
              />
              <VolumeRow
                label="Sound FX"
                value={audio.sfx}
                on={audio.sfxOn}
                onChange={setSfxVolume}
                setOn={setSfxOn}
              />
              <VoiceRow
                label="Reading Voice"
                value={audio.voice}
                options={voiceOptions}
                onChange={(name) => {
                  setVoice(name)
                  // The new voice reads a line, so the player can hear it before choosing.
                  speakVoiceSample()
                }}
              />
            </div>

            <div className="tb-menu-section tb-menu-foot">
              <div className="tb-learn-row">
                <div className="tb-logo">
                  <picture>
                    <source srcSet={import.meta.env.BASE_URL + 'constituting-america.webp'} type="image/webp" />
                    <img
                      src={import.meta.env.BASE_URL + 'constituting-america.png'}
                      alt="Constituting America"
                      width={300}
                      height={266}
                    />
                  </picture>
                </div>
                <div className="tb-learn-text">
                  <div className="tb-learn-label" ref={footLabel}>Learn More At:</div>
                  <a
                    className="tb-menu-link"
                    ref={footLink}
                    href="https://www.constitutingamerica.org"
                    target="_blank"
                    rel="noreferrer"
                  >
                    www.ConstitutingAmerica.org
                  </a>
                </div>
              </div>
              <div className="tb-credits" ref={credits}>Game Design &amp; Coding by Olik Ahren</div>
              <div className="tb-hint" ref={hint}>Drag to pan &middot; scroll or pinch to zoom</div>
            </div>
          </div>
        )}
      </div>

      {toast && <div className="tb-toast">{toast}</div>}

      {sheet === 'hall' && (
        <div className="tb-sheet-scrim" onClick={() => setSheet('none')}>
          <div className="tb-sheet tb-sheet-hall" onClick={(e) => e.stopPropagation()}>
            <div className="tb-sheet-title">Hall of Fame</div>
            {ledger.length === 0 ? (
              <div className="tb-sheet-empty">
                <div className="tb-sheet-empty-title">No victories recorded yet…</div>
              </div>
            ) : (
              <ul className="tb-ledger">
                {ledger
                  .slice()
                  .reverse()
                  .map((entry, i) => (
                    <LedgerRow key={`${entry.name}-${i}`} entry={entry} />
                  ))}
              </ul>
            )}
            <p className="tb-sheet-empty-joke">{hallJoke}</p>
            <button type="button" className="tb-sheet-close" onClick={() => setSheet('none')}>
              Close
            </button>
          </div>
        </div>
      )}

      {flagSheetOpen && (
        /* The same window the history popups use: the same parchment, the same framed
           border and the same X, so the flags sheet looks like every other history
           window on a phone as well as on a desktop. */
        <div className="sp-scrim" onClick={() => closeFlagSheet()}>
          <div className="sp-window sp-window-flags" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="sp-close" onClick={() => closeFlagSheet()} aria-label="Close">
              &times;
            </button>
            <div className="sp-title tb-sheet-title-flags">{FLAG_TITLE}</div>
            <div className="tb-sheet-flag">
              <GrandUnionFlag />
            </div>
            <div className="tb-sheet-actions">
              <button
                type="button"
                className="tb-sheet-play"
                onClick={() => {
                  if (flagReading) {
                    stopSpeaking()
                    setFlagReading(false)
                  } else {
                    setFlagReading(speak(FLAG_SPOKEN, 1, () => setFlagReading(false)))
                  }
                }}
                aria-label={flagReading ? 'Stop reading the flags aloud' : 'Read the flags aloud'}
              >
                {flagReading ? 'Stop Audio' : 'Play Audio'}
              </button>
            </div>
            {FLAG_FLAGS.map((flag) => (
              <div key={flag.heading} className="tb-sheet-flagblock">
                <div className="tb-sheet-heading tb-sheet-flagname">{flag.heading}</div>
                <p className="tb-sheet-lede">{flag.text}</p>
                {flag.sections.map((s) => (
                  <div key={s.heading} className="tb-sheet-section">
                    <div className="tb-sheet-heading">{s.heading}</div>
                    <ul className="tb-sheet-list">
                      {s.bullets.map((b) => (
                        <li key={b.slice(0, 24)}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
