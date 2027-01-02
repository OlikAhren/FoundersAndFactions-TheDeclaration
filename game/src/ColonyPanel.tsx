// The colony panel and the delegate page: a port of the text game's DelegatePanel onto the
// colony store. It reads everything from the stores and takes no props.
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  useColonyStore,
  getApproachOptions,
  isProtectedDelegate,
  DEBATE_EXTRA_DAYS,
  DEBATE_COST_PER_DELEGATE,
  FAILURE_DEADLINE_LABEL,
} from './colonyStore'
import type { ApproachSpec, DebateResult, Delegate } from './colonyStore'
import { useGameState, MEET_COST_PER_DAY } from './gameState'
import { useGameStore } from './gameStore'
import { useUiStore } from './uiStore'
import { playApproachReaction, playDebateReaction } from './sound'
import { speak, stopSpeaking } from './speech'
import colonyOverviews from './legacy/colonyOverviews.json'
import debateAnglesData from './legacy/debateAngles.json'
import delegateImages from './legacy/delegateImages.json'
import { hasPostDeadlineContent } from './legacy/postDeadline'
import './colonyPanel.css'

type Angle = { text: string; min: number; max: number; explanation: string }
const debateAngles = debateAnglesData as Record<string, Angle[]>
const overviews = colonyOverviews as Record<string, string>
const images = delegateImages as Record<string, { file: string; title?: string }>

/** What the player is told after an action. */
type Report =
  | { kind: 'error'; title: string; lines: string[] }
  | {
      kind: 'mail' | 'meet'
      title: string
      lines: string[]
      support: number
      supportBefore?: number
      supportAfter?: number
      cost: number
      days: number
      event: string[]
    }
  | { kind: 'debate'; result: DebateResult }

type Prompt = { kind: 'mail' | 'meet'; delegateId: string }

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`
/** The same count with the capital letter the buttons use. */
const Days = (n: number) => `${n} Day${n === 1 ? '' : 's'}`
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`)
const eventLines = (m?: string | null) => (m ? m.split('\n').filter((l) => l.trim()) : [])
const supportColour = (n: number) => (n >= 80 ? 'high' : n >= 60 ? 'good' : n >= 40 ? 'mid' : 'low')
const profileClass = (p: string) => 'cp-prof-' + p.toLowerCase().replace(/[^a-z]+/g, '-')
const initials = (name: string) => name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('')

// Fisher-Yates shuffle of [0 .. n-1]: the options are shuffled every time a prompt opens so the
// good answer is not always in the same place.
function shuffledIndices(n: number): number[] {
  const idx = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[idx[i], idx[j]] = [idx[j], idx[i]]
  }
  return idx
}

/** The notes with every passage that runs past the deadline set in italics. */
function Notes({ text }: { text: string }) {
  const parts = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text]
  return (
    <p className="cp-notes">
      {parts.map((s, i) =>
        hasPostDeadlineContent(s) ? (
          <em key={i} className="cp-hindsight">{s}</em>
        ) : (
          <span key={i}>{s}</span>
        ),
      )}
    </p>
  )
}


/**
 * The bar along the foot of a notice that shows how long it has left.
 *
 * It keeps its own timer, so the notice above it is not re-rendered every tenth of a
 * second: the notice holds a whole list of delegates, and that list does not change
 * while the bar empties.
 */
function NoticeCountdown({ id, seconds, onDone }: { id: number; seconds: number; onDone: (id: number) => void }) {
  const [left, setLeft] = useState(seconds * 1000)
  const totalRef = useRef(seconds * 1000)

  // The countdown. The time is taken once, when the notice opens, so a change to the
  // setting or another notice opening never restarts this one's timer, and each notice
  // closes on its own schedule rather than waiting for the one above it.
  useEffect(() => {
    const started = Date.now()
    const total = totalRef.current
    const tick = window.setInterval(() => {
      const rest = total - (Date.now() - started)
      if (rest <= 0) {
        window.clearInterval(tick)
        onDone(id)
        return
      }
      setLeft(rest)
    }, 100)
    return () => window.clearInterval(tick)
  }, [id, onDone])

  return (
    <div className="cp-notice-bar" aria-hidden="true">
      <div className="cp-notice-bar-fill" style={{ width: `${(left / totalRef.current) * 100}%` }} />
    </div>
  )
}

/**
 * The notice that tells the player what came of their last action.
 *
 * It sits in the top-left corner of the map rather than over it, so the player can watch the
 * rider travel while they read it, and it clears itself after a while. The question the
 * player asked is not repeated: the notice carries the answer, not the question.
 */
function ResultNotice({
  id,
  report,
  seconds,
  onDone,
}: {
  id: number
  report: Report
  seconds: number
  onDone: (id: number) => void
}) {
  const [closing, setClosing] = useState(false)

  const close = () => {
    setClosing(true)
    window.setTimeout(() => onDone(id), 220)
  }

  const title =
    report.kind === 'debate'
      ? `Public Debate in ${report.result.colonyName}`
      : report.kind === 'error'
        ? report.title
        : report.title

  return (
    <div className={'cp-notice' + (closing ? ' cp-notice-closing' : '')} role="status" aria-live="polite">
      <button type="button" className="cp-notice-x" onClick={close} aria-label="Dismiss">×</button>
      <h3 className="cp-notice-title">{title}</h3>

      {report.kind === 'debate' ? (
        <>
          {eventLines(report.result.eventMessage).map((l, i) => (
            <p key={i} className={'cp-event' + (l.includes('Bad Luck') || l.includes('+1 day') ? ' cp-bad' : '')}>{l}</p>
          ))}
          <ul className="cp-results">
            {report.result.delegateResults.map((d) => (
              <li key={d.name}>
                <span>{d.name}</span>
                <span>
                  {d.oldSupport}% → {d.newSupport}%{' '}
                  <span className={d.change > 0 ? 'cp-up' : d.change < 0 ? 'cp-down' : ''}>
                    ({signed(d.change)}% Change)
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="cp-cost">Total Costs: ${report.result.cost} · {days(report.result.daysTravel)}</p>
        </>
      ) : report.kind === 'error' ? (
        report.lines.map((l, i) => <p key={i} className="cp-small">{l}</p>)
      ) : (
        <>
          {report.event.map((l, i) => (
            <p key={i} className={'cp-event' + (l.includes('Bad Luck') || l.includes('+1 day') ? ' cp-bad' : '')}>{l}</p>
          ))}
          <p className={'cp-notice-support ' + (report.support > 0 ? 'cp-up' : report.support < 0 ? 'cp-down' : '')}>
            Support {report.supportBefore !== undefined ? `${report.supportBefore}% → ${report.supportAfter}% ` : ''}({signed(report.support)}% Change)
          </p>
          <p className="cp-cost">Total Costs: ${report.cost} · {days(report.days)}</p>
        </>
      )}

      <NoticeCountdown id={id} seconds={seconds} onDone={onDone} />
    </div>
  )
}

/** One of a colony's standings: a little marker, the name, the number. */
function StatRow({
  label,
  value,
  colour,
  icon,
}: {
  label: string
  value: string
  /** The colour of the colony's flag, for the row that shows the flag. */
  colour: 'red' | 'orange' | 'green'
  /** An emoji to show instead of the flag. */
  icon?: string
}) {
  return (
    <li className="cp-stat">
      {icon ? (
        <span className="cp-stat-emoji" role="img" aria-label={label}>
          {icon}
        </span>
      ) : (
        <span className={'cp-stat-flag cp-stat-' + colour} aria-hidden="true" />
      )}
      <span className="cp-stat-label">{label}</span>
      <strong className="cp-stat-value">{value}</strong>
    </li>
  )
}

export default function ColonyPanel() {
  const selectedColonyId = useColonyStore((s) => s.selectedColonyId)
  const selectedDelegateId = useColonyStore((s) => s.selectedDelegateId)
  const selectionCount = useColonyStore((s) => s.colonySelectionCount)
  const colonies = useColonyStore((s) => s.colonies)
  const delegates = useColonyStore((s) => s.delegates)
  const currentColony = useColonyStore((s) => s.currentColony)
  const setSelectedDelegateId = useColonyStore((s) => s.setSelectedDelegateId)
  const getTravelTime = useColonyStore((s) => s.getTravelTime)
  const getDaysUntilDeadline = useColonyStore((s) => s.getDaysUntilDeadline)
  const organizePublicDebate = useColonyStore((s) => s.organizePublicDebate)
  const sendCorrespondence = useColonyStore((s) => s.sendCorrespondence)
  const meetPrivately = useColonyStore((s) => s.meetPrivately)
  const dismissDebateResult = useColonyStore((s) => s.dismissDebateResult)
  const closePanel = useColonyStore((s) => s.closePanel)
  const funds = useGameState((s) => s.funds)
  // Subscribing to the date keeps the days-remaining checks live.
  useGameState((s) => s.rideDate ?? s.currentDate)
  const gameStatus = useGameState((s) => s.gameStatus)

  /** True while the brief for the colony is being read aloud. */
  const [reading, setReading] = useState(false)
  /** True while a delegate's historical notes are being read aloud. */
  const [notesReading, setNotesReading] = useState(false)
  // The notices stack up in the corner of the map, one for each action the player takes.
  const [notices, setNotices] = useState<{ id: number; report: Report }[]>([])
  const nextNoticeId = useRef(1)
  // The delegates whose support the player has chosen to reveal, in History Mode.
  const revealed = useUiStore((s) => s.revealed)
  const revealSupport = useUiStore((s) => s.revealSupport)
  // The delegate whose committee note is on screen, if any.
  const [committeeNote, setCommitteeNote] = useState<string | null>(null)
  const historyMode = useUiStore((s) => s.historyMode)
  const noticeSeconds = useUiStore((s) => s.noticeSeconds)
  // With "Auto-Hide Delegate Info Panel" turned on, the panel steps aside as soon as an
  // action fires, so the rider or the carriage setting off across the map can be watched.
  // The result notice stays on the map either way: it lives outside the panel.
  const autoHidePanel = useUiStore((s) => s.autoHidePanel)
  const hidePanelForAnimation = useCallback(() => {
    if (autoHidePanel) closePanel()
  }, [autoHidePanel, closePanel])
  // The colonies' live stats. The hook sits with the others, before the early return.
  const colonyStats = useGameStore((s) => s.colonyStats)
  const [debatePrompt, setDebatePrompt] = useState(false)
  // No angle is chosen until the owner picks one: the debate prompt opens with every
  // option unselected, so the argument is a deliberate choice rather than the first entry.
  const [angle, setAngle] = useState<number | null>(null)
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [choice, setChoice] = useState<number | null>(null)
  const [order, setOrder] = useState<number[]>([])

  // Every colony click (even on the selected colony) drops the open delegate and any prompt.
  useEffect(() => {
    setSelectedDelegateId(null)
    setDebatePrompt(false)
    setPrompt(null)
    setChoice(null)
    setOrder([])
    // Moving to another colony stops any reading of the last one's brief.
    stopSpeaking()
    setReading(false)
  }, [selectionCount, selectedColonyId, setSelectedDelegateId])

  // Leaving a delegate closes its approach prompt.
  useEffect(() => {
    setPrompt(null)
    setChoice(null)
    setOrder([])
  }, [selectedDelegateId])

  const colony = colonies.find((c) => c.id === selectedColonyId)
  // The welcome for History Mode, shown once when the game loads.
  const [historyIntro, setHistoryIntro] = useState(historyMode)
  useEffect(() => {
    if (historyMode) setHistoryIntro(true)
    else setHistoryIntro(false)
  }, [historyMode])

  // The result notices belong over the map, so they stay up even with no colony panel open.
  // Each one sits below the last, and they stack upward as the ones above them close.
  const closeNotice = useCallback((id: number) => {
    setNotices((ns) => ns.filter((n) => n.id !== id))
  }, [])
  const notice = notices.length > 0 ? (
    <div className="cp-notices">
      {notices.map((n) => (
        <ResultNotice
          key={n.id}
          id={n.id}
          report={n.report}
          seconds={noticeSeconds}
          onDone={closeNotice}
        />
      ))}
    </div>
  ) : null

  if (!colony) return notice
  const colonyName = colony.name
  const colonyDelegates = delegates.filter((d) => d.colony === colonyName)
  const delegate: Delegate | undefined = selectedDelegateId ? delegates.find((d) => d.id === selectedDelegateId) : undefined

  const rideTime = getTravelTime(currentColony, colonyName)
  const daysRemaining = getDaysUntilDeadline()

  const showReport = (r: Report | null) => {
    if (!r) return
    if (r.kind !== 'debate') dismissDebateResult()
    // Each result joins the stack, so two actions in quick succession both stay on screen.
    setNotices((ns) => [...ns, { id: nextNoticeId.current++, report: r }])
  }

  // ---- Public debate ----
  const debateBaseCost = colonyDelegates.length * DEBATE_COST_PER_DELEGATE
  const debateBaseDays = rideTime + DEBATE_EXTRA_DAYS
  let debateDisabled: string | null = null
  if (gameStatus !== 'playing') debateDisabled = 'The game is over — restart to play again.'
  else if (colonyDelegates.length === 0) debateDisabled = 'There are no delegates in this state.'
  else if (debateBaseDays > daysRemaining)
    debateDisabled = `The debate cannot be completed before ${FAILURE_DEADLINE_LABEL} — it takes ${debateBaseDays} day(s) but only ${daysRemaining} day(s) remain.`
  else if (funds < debateBaseCost)
    debateDisabled = `Not enough funds: the debate costs at least $${debateBaseCost} ($${DEBATE_COST_PER_DELEGATE} per delegate).`
  const angleOptions = debateAngles[colonyName] ?? []

  const confirmDebate = () => {
    if (angle === null) return
    setDebatePrompt(false)
    const result = organizePublicDebate(colonyName, angle)
    if (!result.success) {
      showReport({ kind: 'error', title: 'Debate not held', lines: [result.message ?? 'The debate could not be organized.'] })
      return
    }
    // The carriage sets out for the debate: the panel gets out of the way of the animation.
    hidePanelForAnimation()
    const dr = useColonyStore.getState().debateResult
    if (dr) {
      // The debate's result pops up in the corner of the map, and the crowd is heard.
      playDebateReaction(dr.outcome)
      setNotices((ns) => [...ns, { id: nextNoticeId.current++, report: { kind: 'debate', result: dr } }])
    }
  }

  // ---- Approach prompt (mail / meet) ----
  const optionsFor = (d: Delegate, kind: 'mail' | 'meet'): ApproachSpec[] => getApproachOptions(d, kind)

  const openApproach = (d: Delegate, kind: 'mail' | 'meet') => {
    const opts = optionsFor(d, kind)
    if (opts.length === 0) {
      run(d, kind, undefined)
      return
    }
    setOrder(shuffledIndices(opts.length))
    setChoice(null) // nothing pre-selected
    setPrompt({ kind, delegateId: d.id })
  }

  const run = (d: Delegate, kind: 'mail' | 'meet', approach: ApproachSpec | undefined) => {
    // The delegate's reaction to the response the player chose is heard first, and the
    // rider or the buggy sets off after it.
    playApproachReaction(approach?.band ?? 'neutral')
    const result = kind === 'mail' ? sendCorrespondence(d.id, d.colony, approach) : meetPrivately(d.id, approach)
    if (!result.success) {
      showReport({
        kind: 'error',
        title: kind === 'mail' ? 'Letter not sent' : 'Meeting not possible',
        lines: [result.message ?? (kind === 'mail' ? 'Cannot send correspondence.' : 'Insufficient personal funds!')],
      })
      return
    }
    // The rider or the carriage sets off on the map: the panel gets out of the way.
    hidePanelForAnimation()
    setNotices((ns) => [...ns, { id: nextNoticeId.current++, report: {
      kind,
      title: kind === 'mail' ? `Letter sent to ${d.name}` : `Met with ${d.name}`,
      lines: approach ? [`Approach: ${approach.text}`] : [],
      support: result.supportChange ?? 0,
      supportBefore: result.supportBefore,
      supportAfter: result.supportAfter,
      cost: result.cost,
      days: result.daysTravel,
      event: eventLines(result.eventMessage),
    } }])
  }

  const confirmApproach = () => {
    if (!prompt || choice === null || !delegate) return
    const spec = optionsFor(delegate, prompt.kind)[choice]
    setPrompt(null)
    setChoice(null)
    run(delegate, prompt.kind, spec)
  }

  // The approach options for the open prompt, shared by the delegate page and the window.
  const opts = prompt && delegate && prompt.delegateId === delegate.id ? optionsFor(delegate, prompt.kind) : []
  const shown = order.length === opts.length ? order : opts.map((_, i) => i)

  // ---- Pop-up windows ----
  // The questions a player must answer open in a window over the map, and the result of
  // their answer opens in another one.
  const renderWindows = () => (
    <>
      {prompt && delegate && prompt.delegateId === delegate.id && (
        <div
          className="cp-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Choose an approach"
          onClick={() => { setPrompt(null); setChoice(null) }}
        >
          <div className="cp-modal" onClick={(e) => e.stopPropagation()}>
            <section className="cp-prompt">
              <h3>{prompt.kind === 'mail' ? 'How will you write to' : 'How will you approach'} {delegate.name}?</h3>
              <div role="radiogroup" className="cp-options">
                {shown.map((i) => (
                  <label key={i} className={'cp-option' + (choice === i ? ' cp-option-on' : '')}>
                    <input type="radio" name="cp-approach" checked={choice === i} onChange={() => setChoice(i)} />
                    <span>{opts[i].text}</span>
                  </label>
                ))}
              </div>
              <div className="cp-row">
                <button className="cp-btn cp-btn-go" onClick={confirmApproach} disabled={choice === null} title={choice === null ? 'Choose one of the options above first.' : undefined}>
                  {prompt.kind === 'mail' ? 'Send' : 'Meet'}
                </button>
                <button className="cp-btn cp-btn-quiet" onClick={() => { setPrompt(null); setChoice(null) }}>Cancel</button>
              </div>
            </section>
          </div>
        </div>
      )}

      {historyIntro && (
        <div className="cp-overlay" role="dialog" aria-modal="true" aria-label="History Mode" onClick={() => setHistoryIntro(false)}>
          <div className="cp-modal" onClick={(e) => e.stopPropagation()}>
            <section className="cp-prompt cp-prompt-intro">
              <h3>HISTORY MODE</h3>
              <p className="cp-small cp-intro-text">
                History Mode is on. You will have to read each delegate's Historical Notes to
                reveal their current support level. This can be disabled in the Menu.
              </p>
              <div className="cp-row">
                <button className="cp-btn cp-btn-go" onClick={() => setHistoryIntro(false)}>Begin</button>
              </div>
            </section>
          </div>
        </div>
      )}

      {committeeNote && (
        <div className="cp-overlay" role="dialog" aria-modal="true" aria-label="Committee of Five" onClick={() => setCommitteeNote(null)}>
          <div className="cp-modal" onClick={(e) => e.stopPropagation()}>
            <section className="cp-prompt">
              <h3>You are playing as the Committee of Five</h3>
              <p className="cp-small">
                {committeeNote} is one of the five members of the Committee of Five. You are the
                Committee of Five: it is your colleagues who carry the letters and hold the private
                meetings, so you cannot approach them yourself.
              </p>
              <div className="cp-row">
                <button className="cp-btn cp-btn-go" onClick={() => setCommitteeNote(null)}>Understood</button>
              </div>
            </section>
          </div>
        </div>
      )}

      {debatePrompt && (
        <div
          className="cp-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Choose a debate angle"
          onClick={() => setDebatePrompt(false)}
        >
          <div className="cp-modal" onClick={(e) => e.stopPropagation()}>
            <section className="cp-prompt">
              <h3>{colonyName}’s Debate</h3>
              <div role="radiogroup" className="cp-options">
                {angleOptions.map((a, i) => (
                  <label key={i} className={'cp-option' + (angle === i ? ' cp-option-on' : '')}>
                    <input type="radio" name="cp-angle" checked={angle === i} onChange={() => setAngle(i)} />
                    <span>{a.text}</span>
                  </label>
                ))}
              </div>
              <div className="cp-row">
                <button
                  className="cp-btn cp-btn-go"
                  disabled={angle === null}
                  title={angle === null ? 'Choose the angle the debate will take.' : undefined}
                  onClick={confirmDebate}
                >
                  Organize
                </button>
                <button className="cp-btn cp-btn-quiet" onClick={() => setDebatePrompt(false)}>Cancel</button>
              </div>
            </section>
          </div>
        </div>
      )}

    </>
  )

  if (delegate) {
    const protectedDel = isProtectedDelegate(delegate)
    const president = !!delegate.continentalCongressPresident
    const full = delegate.supportLevel >= 100
    const portrait = images[delegate.id]
    const src = portrait ? `${import.meta.env.BASE_URL}delegate-images/${portrait.file.replace(/^delegate-images\//, '')}` : null

    const travel = getTravelTime(currentColony, delegate.colony)
    const hasRider = (colonies.find((c) => c.name === currentColony)?.postalRiders ?? 0) > 0
    const subsidy = colonies.find((c) => c.name === delegate.colony)?.postalSubsidies ?? 0
    const maxMailCost = travel + (travel > 1 ? 1 : 0)
    const canArrive = travel <= daysRemaining

    let mailWhy: string | null = null
    if (gameStatus !== 'playing') mailWhy = 'The game is over — restart to play again.'
    else if (protectedDel) mailWhy = president ? 'The Continental Congress President cannot be contacted by correspondence.' : 'Committee of Five members cannot be contacted by correspondence.'
    else if (full) mailWhy = `${delegate.name} already fully supports independence — no further contact is needed.`
    else if (!canArrive) mailWhy = `Cannot mail: the letter would arrive after ${FAILURE_DEADLINE_LABEL} (${travel} day ride, ${daysRemaining} days left)`
    else if (!hasRider) mailWhy = 'No postal rider is available at your current location.'
    else if (subsidy < maxMailCost) mailWhy = `${delegate.colony}'s postal subsidy cannot cover the postage ($${maxMailCost}).`

    let meetWhy: string | null = null
    if (gameStatus !== 'playing') meetWhy = 'The game is over — restart to play again.'
    else if (protectedDel) meetWhy = president ? 'The Continental Congress President cannot be met in private.' : 'Committee of Five members cannot be met in private.'
    else if (full) meetWhy = `${delegate.name} already fully supports independence — no further contact is needed.`
    else if (!canArrive) meetWhy = `Cannot meet: the meeting would happen after ${FAILURE_DEADLINE_LABEL} (${travel} day ride, ${daysRemaining} days left)`
    else if (funds < MEET_COST_PER_DAY) meetWhy = `Not enough funds: a private meeting costs $${MEET_COST_PER_DAY} per day of travel.`

    return (
      <>
        {notice}
        {renderWindows()}
        <aside className="cp-panel" aria-label={`${delegate.name}, delegate of ${delegate.colony}`}>
        <div className="cp-scroll">
          <button className="cp-back" onClick={() => setSelectedDelegateId(null)}>← Back to {colonyName}</button>
          <h2 className="cp-title">{delegate.name}</h2>
          {protectedDel && <span className="cp-badge">{president ? '★ Continental Congress President' : '★ Committee of Five'}</span>}
          <div className="cp-portrait-wrap">
            {src ? (
              <img className="cp-portrait" src={src} alt={`Portrait of ${delegate.name}`} title={portrait?.title ? `Portrait from Wikipedia: ${portrait.title}` : undefined} />
            ) : (
              <div className="cp-portrait cp-initials" aria-label={`No portrait available for ${delegate.name}`}>{initials(delegate.name)}</div>
            )}
          </div>

          {historyMode && !revealed[delegate.id] ? (
            <div className="cp-meter cp-meter-hidden">
              <div className="cp-meter-row"><span>Support for Independence</span><strong>NOT YET KNOWN</strong></div>
              <div className="cp-bar cp-bar-unknown" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
                <div className="cp-bar-fill cp-bar-fill-unknown" style={{ width: '100%' }} />
              </div>
            </div>
          ) : (
            <div className="cp-meter">
              <div className="cp-meter-row"><span>Support for Independence</span><strong>{delegate.supportLevel}%</strong></div>
              <div className="cp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={delegate.supportLevel}>
                <div className={'cp-bar-fill cp-s-' + supportColour(delegate.supportLevel)} style={{ width: `${delegate.supportLevel}%` }} />
              </div>
            </div>
          )}

          <p className="cp-profile">Personality Type: <strong className={profileClass(delegate.profile)}>{delegate.profile}</strong></p>


          <div className="cp-actions">
            <button
              className="cp-btn cp-btn-mail"
              disabled={!protectedDel && !!mailWhy}
              title={mailWhy ?? 'Send a letter by Postal Rider'}
              onClick={() => (protectedDel ? setCommitteeNote(delegate.name) : openApproach(delegate, 'mail'))}
            >
              Mail Correspondence
              <small>
                {delegate.colony} Pays the Postage (${maxMailCost} from its subsidy) - Needs a Rider from {currentColony} -{' '}
                {Days(travel)} Ride
              </small>
            </button>
            <button
              className="cp-btn cp-btn-meet"
              disabled={!protectedDel && !!meetWhy}
              title={meetWhy ?? 'Meet this delegate in private'}
              onClick={() => (protectedDel ? setCommitteeNote(delegate.name) : openApproach(delegate, 'meet'))}
            >
              Meet in Private
              <small>
                Requires ${MEET_COST_PER_DAY} per day from the Committee of Five Funds - {Days(travel)} Ride - Moves you to {delegate.colony}
              </small>
            </button>
          </div>

          <div className="cp-notes-head">
            <h3 className="cp-h3">Historical Notes</h3>
            <button
              type="button"
              className="cp-btn cp-btn-quiet cp-small-btn"
              onClick={() => {
                if (notesReading) {
                  stopSpeaking()
                  setNotesReading(false)
                } else {
                  setNotesReading(speak(delegate.overview, 1, () => setNotesReading(false)))
                }
              }}
              aria-label={notesReading ? `Stop reading the historical notes for ${delegate.name}` : `Read the historical notes for ${delegate.name} aloud`}
            >
              {notesReading ? 'Stop Audio' : 'Play Audio'}
            </button>
          </div>
          {hasPostDeadlineContent(delegate.overview) && (
            <p className="cp-small cp-hindsight">Passages in italics tell what happened after {FAILURE_DEADLINE_LABEL} — the deadline this game is played against.</p>
          )}
          <Notes text={delegate.overview} />

          {historyMode && !revealed[delegate.id] && (
            <button
              type="button"
              className="cp-btn cp-btn-reveal cp-btn-reveal-below"
              onClick={() => revealSupport(delegate.id)}
            >
              Reveal Support Level
            </button>
          )}

        </div>
      </aside>
      </>
    )
  }

  // ---- Colony page ----
  const overview = overviews[colonyName] || ''
  // The colony's current standing, shown under its title.
  const colonyStat = colonyStats[colonyName]
  // The colour of the colony's flag: the same green, orange and red the map's flags use.
  const supportPct =
    colonyStat && colonyStat.support[1] > 0 ? (colonyStat.support[0] / colonyStat.support[1]) * 100 : 0
  const colonyColour: 'red' | 'orange' | 'green' = supportPct >= 51 ? 'green' : supportPct >= 25 ? 'orange' : 'red'
  return (
    <>
    {notice}
    <aside className="cp-panel" aria-label={`${colonyName} colony`}>
      <div className="cp-scroll">
        <h2 className={'cp-title cp-title-' + colonyColour}>{colonyName}</h2>

        <ul className="cp-stats">
          <StatRow
            label="Delegate Support"
            value={
              colonyStat && colonyStat.support[1] > 0
                ? `${Math.round((colonyStat.support[0] / colonyStat.support[1]) * 100)}% (${colonyStat.support[0]} of ${colonyStat.support[1]})`
                : 'No delegates'
            }
            colour={colonyColour}
          />
          <StatRow
            label="Postal Subsidy"
            value={colonyStat ? `$${colonyStat.subsidy}` : '$0'}
            colour={!colonyStat || colonyStat.subsidy < 5 ? 'red' : colonyStat.subsidy < 10 ? 'orange' : 'green'}
            icon="💰"
          />
          <StatRow
            label="Postal Riders"
            value={colonyStat ? String(colonyStat.riders) : '0'}
            colour={!colonyStat || colonyStat.riders < 1 ? 'red' : colonyStat.riders < 2 ? 'orange' : 'green'}
            icon="🐴"
          />
        </ul>

        <button
          className="cp-btn cp-btn-debate"
          disabled={debateDisabled !== null}
          title={debateDisabled ?? `Organize a Public Debate in ${colonyName}: ride + ${DEBATE_EXTRA_DAYS} days, $${DEBATE_COST_PER_DELEGATE} per delegate`}
          aria-label={debateDisabled ? `Organize Public Debate (unavailable: ${debateDisabled})` : 'Organize Public Debate'}
          onClick={() => { setAngle(null); setDebatePrompt(true) }}
        >
          Organize Public Debate
          <small>
            Requires At Least {Days(debateBaseDays)} + ${DEBATE_COST_PER_DELEGATE} per Delegate from the Committee of Five’s Funds
          </small>
        </button>

        {renderWindows()}

        <p className="cp-ride">Ride Time: {Days(rideTime)}</p>

        {overview && (
          <section className="cp-about">
            <div className="cp-about-head">
              <h3>About {colonyName}</h3>
              <button
                className="cp-btn cp-btn-quiet cp-small-btn"
                onClick={() => {
                  if (reading) {
                    stopSpeaking()
                    setReading(false)
                  } else {
                    setReading(speak(overview, 1, () => setReading(false)))
                  }
                }}
                aria-label={reading ? `Stop reading the brief for ${colonyName}` : `Read the brief for ${colonyName} aloud`}
              >
                {reading ? 'Stop Audio' : 'Play Audio'}
              </button>
            </div>
            <p className="cp-about-text">{overview}</p>
          </section>
        )}

        <h3 className="cp-h3">Delegates</h3>
        <p className="cp-small">Click a delegate from {colonyName}.</p>
        <ul className="cp-delegates">
          {colonyDelegates.map((d) => (
            <li key={d.id}>
              <button className={'cp-delegate ' + profileClass(d.profile)} onClick={() => setSelectedDelegateId(d.id)}>
                <span className="cp-d-name">{d.name}{isProtectedDelegate(d) && <span className="cp-star" title={d.continentalCongressPresident ? 'Continental Congress President' : 'Committee of Five'}> ★</span>}</span>
                <span className="cp-d-meta">
                  <span className="cp-d-prof">{d.profile}</span>
                  {!historyMode || revealed[d.id] ? (
                    <span className="cp-d-sup">Support {d.supportLevel}%</span>
                  ) : (
                    <span className="cp-d-sup cp-d-sup-hidden">Support ?</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
    </>
  )
}
