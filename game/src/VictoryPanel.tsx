// The victory panel: the moment the colonies have won, the player is asked whether to record
// the win in the Hall of Fame or to risk carrying on at the next difficulty level.
//
// This follows the text game's rule. There, at a victory the player is offered a choice: put
// your name in the Hall of Fame and begin again at Easy, or keep your colonies, your purse and
// your remaining days and take on the next level, with no entry for that attempt.
import { useState } from 'react'
import { useGameState, DIFFICULTIES, TOTAL_COLONIES } from './gameState'
import { useColonyStore } from './colonyStore'
import { useGameStore } from './gameStore'
import './victoryPanel.css'

export default function VictoryPanel() {
  const gameStatus = useGameState((s) => s.gameStatus)
  const difficulty = useGameState((s) => s.difficulty)
  const next = useGameState((s) => s.nextDifficulty())
  const advance = useGameState((s) => s.advanceDifficulty)
  const record = useGameState((s) => s.recordVictory)
  const restart = useGameState((s) => s.restart)
  const daysLeft = useColonyStore((s) => s.getDaysUntilDeadline())
  const green = useGameStore((s) => s.colonyStats)

  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [recorded, setRecorded] = useState('')

  if (gameStatus !== 'victory') return null

  const current = DIFFICULTIES[difficulty]
  const greenCount = Object.values(green).filter((s) => {
    const [g, total] = s.support
    return total > 0 && Math.round((g / total) * 100) >= 51
  }).length
  // The next level can only be carried on to while there is time left in the game.
  const canCarryOn = !!next && daysLeft > 0
  const nextDiff = next ? DIFFICULTIES[next] : null

  const doRecord = () => {
    const ok = record(name)
    if (!ok) {
      setError('Please enter a name of 2 to 24 characters.')
      return
    }
    setError('')
    setRecorded(name.trim())
  }

  // A new game starts over at Easy.
  const doRestart = () => {
    restart()
    window.location.reload()
  }

  return (
    <div className="vp-overlay" role="dialog" aria-modal="true" aria-label="Victory">
      <div className="vp-card">
        <h2 className="vp-title">🏆 Victory!</h2>
        <p className="vp-line">The Declaration is signed!</p>

        {recorded ? (
          <>
            <p className="vp-line vp-recorded">Recorded as {recorded}. Your victory is in the Hall of Fame!</p>
            <div className="vp-actions">
              <button type="button" className="vp-btn vp-btn-primary" onClick={doRestart}>
                New Game at Easy
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="vp-line">
              Would you like to record this victory in the Hall of Fame
              {canCarryOn ? ', or take on the next level?' : '?'}
            </p>
            {canCarryOn && nextDiff && (
              <p className="vp-line vp-next">
                <strong>
                  {nextDiff.label} ({nextDiff.tier}, {nextDiff.requiredGreenColonies}/{TOTAL_COLONIES}{' '}
                  colonies green)
                </strong>
                <br />
                <span className="vp-small">
                  Record it and a new game begins at Easy — or keep going with your colonies, your
                  funds and your {daysLeft} remaining day{daysLeft === 1 ? '' : 's'}, for no Hall of
                  Fame entry on this attempt.
                </span>
              </p>
            )}
            {!canCarryOn && nextDiff && (
              <p className="vp-line vp-small">
                There is no time left before July 2, so there is nothing to carry on into.
              </p>
            )}
            {!nextDiff && (
              <p className="vp-line vp-small">You have already reached the hardest level.</p>
            )}

            <p className="vp-line vp-small">
              Won on {current.label} ({current.tier}) with {greenCount} of {TOTAL_COLONIES} colonies
              green.
            </p>

            <label className="vp-label" htmlFor="victory-name">
              Your name for the Hall of Fame
            </label>
            <div className="vp-name-row">
              <input
                id="victory-name"
                type="text"
                className="vp-input"
                value={name}
                maxLength={24}
                onChange={(e) => {
                  setName(e.target.value)
                  setError('')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') doRecord()
                }}
              />
              <button type="button" className="vp-btn vp-btn-primary" onClick={doRecord}>
                Record this victory
              </button>
            </div>
            {error && (
              <p className="vp-error" role="alert">
                {error}
              </p>
            )}

            <div className="vp-actions">
              {canCarryOn && nextDiff && (
                <button
                  type="button"
                  className="vp-btn vp-btn-gold"
                  title="Carry this run on at the next difficulty. Your colonies, funds and remaining days carry over, and this attempt is not recorded."
                  onClick={advance}
                >
                  Continue at {nextDiff.tier} ({nextDiff.requiredGreenColonies}/{TOTAL_COLONIES})
                </button>
              )}
              <button type="button" className="vp-btn" onClick={doRestart}>
                Restart Game
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
