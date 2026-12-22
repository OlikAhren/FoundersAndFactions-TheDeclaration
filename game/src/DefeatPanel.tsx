// The defeat panel: the moment the run is lost, the player is told so plainly.
//
// The text game ends a run in three ways: the colonies vote the Declaration
// through, the Committee of Five runs out of money, or July 2 arrives without
// enough colonies green. The three-dimensional game follows the same rule, and
// this is the window that tells the player which one happened.
import { useGameState, DIFFICULTIES, TOTAL_COLONIES } from './gameState'
import { useGameStore } from './gameStore'
import './victoryPanel.css'

export default function DefeatPanel() {
  const gameStatus = useGameState((s) => s.gameStatus)
  const failureReason = useGameState((s) => s.failureReason)
  const difficulty = useGameState((s) => s.difficulty)
  const currentDate = useGameState((s) => s.currentDate)
  const restart = useGameState((s) => s.restart)
  const colonyStats = useGameStore((s) => s.colonyStats)

  if (gameStatus !== 'failed') return null

  const current = DIFFICULTIES[difficulty]
  const greenCount = Object.values(colonyStats).filter((s) => {
    const [g, total] = s.support
    return total > 0 && Math.round((g / total) * 100) >= 51
  }).length
  const needed = current.requiredGreenColonies
  const outOfMoney = failureReason === 'funds'

  const doRestart = () => {
    restart()
    window.location.reload()
  }

  return (
    <div className="vp-overlay" role="dialog" aria-modal="true" aria-label="Defeat">
      <div className="vp-card">
        <h2 className="vp-title vp-title-defeat">The Declaration failed</h2>

        {outOfMoney ? (
          <p className="vp-line">
            The Committee of Five had no money left to spend, and the votes were not won.
          </p>
        ) : (
          <p className="vp-line">
            July 2 arrived, and the colonies had not voted for independence. The Congress
            adjourned without a Declaration.
          </p>
        )}

        <p className="vp-line vp-next">
          <strong>
            {current.label} ({current.tier}, {needed}/{TOTAL_COLONIES} colonies green)
          </strong>
          <br />
          <span className="vp-small">
            {greenCount} of {TOTAL_COLONIES} colonies were green on {currentDate}, and{' '}
            {needed} were needed.
          </span>
        </p>

        <div className="vp-actions">
          <button type="button" className="vp-btn vp-btn-primary" onClick={doRestart}>
            New Game at Easy
          </button>
        </div>
      </div>
    </div>
  )
}
