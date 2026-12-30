/**
 * Player intents. The UI never changes game state itself: it calls one of these, the
 * authority (the Colyseus room, or the offline stand-in) validates it, and the result
 * comes back as an updated profile or an event.
 */

let transport = null

/** Installs the active connection: `{ send(type, payload) }`. */
export function setTransport(next) {
  transport = next
}

export function send(type, payload) {
  if (!transport) return
  transport.send(type, payload)
}

export const actions = {
  /** Hands on cart `index` at the gym; off it. */
  train: (index) => send('train', { index }),
  leave: () => send('leave'),
  /** Lets the sushi go, the meter stopped at `timing` (0 to 1). */
  throw: (timing) => send('throw', { timing }),
  /** Pops the gym's bubble `id`. */
  pop: (id) => send('pop', { id }),
  /** Buys rice `id`, at its shelf; rolls it from now on. */
  unlock: (id) => send('unlock', { id }),
  use: (id) => send('use', { id }),
  /** Opens egg `id`, standing at it. */
  hatch: (id) => send('hatch', { id }),
  /** Takes pet `id` along or leaves it; without one, the three strongest. */
  pet: (id) => send('pet', { id }),
  /** Puts on hat `id`; '' takes it off. */
  wear: (id) => send('wear', { id }),
  /** Buys `sku` (balance.js PRODUCTS) with Cash. */
  buy: (sku) => send('buy', { sku }),
  rebirth: () => send('rebirth'),
  claimDaily: () => send('claimDaily'),
  claimPlaytime: (index) => send('claimPlaytime', { index }),
  /** Collects today's quest `index`, or the bonus after the last. */
  claimQuest: (index) => send('claimQuest', { index }),
  /** A rewarded ad Bloxity says was watched; the server verifies the token. */
  adReward: (placement, rewardToken) => send('adReward', { placement, rewardToken }),
}
