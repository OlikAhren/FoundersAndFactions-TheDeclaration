// The travel director: it watches what the player does and sends the right sprites across the
// map - a postal rider carries a letter, the Committee's carriage sets out for a debate or a
// private meeting, and a column of British redcoats appears when a rider runs into the army.
//
// It lives in its own file so the colony data it needs loads with it, not with the first paint.
import { useEffect } from 'react'
import { onColonyAction, useColonyStore } from './colonyStore'
import { useTravelStore } from './travelStore'
import { playMilitary } from './sound'
import { labelPos } from './Travel'
import { useGameState, shiftDate } from './gameState'
import { playHorseAndBuggy, playHorseRider } from './sound'

export default function TravelDirector() {
  const addMove = useTravelStore((s) => s.addMove)
  const selectColonyByName = useColonyStore((s) => s.selectColonyByName)
  const setCarriageColony = useTravelStore((s) => s.setCarriageColony)

  // A ?select=Pennsylvania query parameter opens that colony's panel, so the panel can be
  // reached from a link or a screenshot without hunting for the flag on the map.
  useEffect(() => {
    const name = new URLSearchParams(window.location.search).get('select')
    if (name) selectColonyByName(name)
  }, [selectColonyByName])

  // A ?carriage=New%20Jersey query parameter parks the Committee's carriage in a colony.
  useEffect(() => {
    const name = new URLSearchParams(window.location.search).get('carriage')
    if (name) setCarriageColony(name)
  }, [setCarriageColony])

  const britishPost = useTravelStore((s) => s.britishPost)
  const clearBritish = useTravelStore((s) => s.clearBritish)

  useEffect(
    () =>
      onColonyAction((info) => {
        const startedAt = Date.now()
        // A ride that meets the British is interrupted: the column stands where it happened.
        const metBritish = /british/i.test(info.eventMessage ?? '')
        const kind = info.kind === 'mail' ? 'rider' : 'carriage'
        // A postal rider setting off for another colony is heard on the road, and so is
        // the Committee's carriage and buggy.
        if (info.kind === 'mail') playHorseRider()
        else playHorseAndBuggy()
        addMove({
          kind,
          fromColony: info.fromColony,
          toColony: info.toColony,
          startedAt,
          // The crossing is shown at a steady pace, whatever the calendar says.
          durationMs: 6000,
          // The calendar was already advanced by the action, so the ride set out `days` ago.
          days: info.days,
          startDate: shiftDate(useGameState.getState().currentDate, -info.days),
        })
        if (metBritish) {
          // The troops are heard before they are seen. They march from wherever they are
          // standing to the colony the rider was bound for, and stand over its name.
          playMilitary()
          clearBritish()
          addMove({
            kind: 'british',
            fromColony: info.fromColony,
            toColony: info.toColony,
            startedAt: startedAt + 2500,
            durationMs: 4000,
            fromPos: britishPost,
            toPos: labelPos(info.toColony),
          })
        }
      }),
    [addMove, britishPost, clearBritish],
  )

  return null
}

