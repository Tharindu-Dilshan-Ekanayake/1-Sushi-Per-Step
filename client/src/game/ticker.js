import { cartAt, eggAt, inField, inThrowZone, standAt } from '@shared/world'

import { getGame } from '../store/game'
import { runtime } from './runtime'
import { syncFlight } from './throwing'

const TICK_MS = 100

/**
 * The 10 Hz bridge between the frame-rate world and the UI: which shelf, egg or cart you're
 * at, and how your throw is coming along. This - not the render loop - is what writes them
 * into the store, and only when something actually changed.
 *
 * @returns {() => void} stop
 */
export function startGameTicker() {
  const id = setInterval(() => {
    const game = getGame()
    const { player } = runtime
    const { x, z } = player.position
    const { zone } = game
    const stand = standAt(x, z)
    const egg = eggAt(x, z)
    const near = player.cart < 0 ? cartAt(x, z, 1) : -1
    const place = inThrowZone(x, z) ? 'throw' : inField(x, z) ? 'field' : ''
    if (zone.stand !== stand || zone.egg !== egg || zone.cart !== player.cart || zone.near !== near || zone.place !== place) {
      game.setZone({ stand, egg, cart: player.cart, near, place })
    }
    syncFlight()
  }, TICK_MS)
  return () => clearInterval(id)
}
