/**
 * How fast the game goes: somebody ordinary plays the real rules (shared/logic.js), and this
 * prints when they get what. Run it after changing balance.js: `node scripts/balance-sim.mjs`.
 */
import { CARTS, EGGS, PRODUCTS, PUSH_METRES, RICES, RICH, TRAIN_INTERVAL, WALK_SPEED, ZONES } from '../shared/balance.js'
import { formatNumber } from '../shared/format.js'
import { addXp, applyPush, applyRebirth, applyThrow, applyTrain, atCap, bestCart, bestTeam, buyProduct, createProfile, guideDone, hatchEgg, powerPerPush, unlockRice } from '../shared/logic.js'
import { mulberry32 } from '../shared/rng.js'

const PLAYER = {
  /** Seconds on the rice before a throw, how much of the way is over fresh rice. */
  roll: 40, fresh: 0.75,
  /** Walking over, aiming, the flight and back; to the gym and back; to a shelf. */
  throw: 14, gym: 8, shop: 8,
  /** How well they stop the meter. */
  timing: 0.8,
  /** Seconds at the gym at a time, and what bubbles add to it. */
  train: 60, bubbles: 1.25,
  hours: 30,
}

const rand = mulberry32(7)
const p = createProfile('sim', 'Sim')
let t = 0
const at = () => `${String(Math.floor(t / 3600)).padStart(2)}h ${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}m`
const log = (what) => console.log(`${at()}  ${what.padEnd(34)} lv ${String(p.level).padStart(3)}  $${formatNumber(p.cash)}  power ${formatNumber(p.power)}`)
let farthest = -1
const eggs = {}

while (t < PLAYER.hours * 3600) {
  const pushes = Math.round((PLAYER.roll * WALK_SPEED * PLAYER.fresh) / PUSH_METRES)
  for (let i = 0; i < pushes; i += 1) applyPush(p, 0)
  t += PLAYER.roll
  const { zone, cash } = applyThrow(p, PLAYER.timing, 0, { guided: p.stats.throws === 0, rich: rand() < RICH.chance })
  t += PLAYER.throw
  if (zone > farthest) {
    farthest = zone
    log(`reaches ${ZONES[zone].name}, +$${formatNumber(cash)}`)
  }
  const next = RICES[p.rices.length]
  if (next && p.cash >= next.price) {
    unlockRice(p, next.id)
    t += PLAYER.shop
    log(`buys ${next.name}`)
  }
  // Whatever costs little next to the rice they're saving for.
  for (const [sku, { grant, price, name }] of Object.entries(PRODUCTS)) {
    if (!grant.pass || p.passes[grant.pass] || price > p.cash || price > 0.5 * (RICES[p.rices.length]?.price ?? Infinity)) continue
    buyProduct(p, sku, 0)
    log(`buys ${name}`)
  }
  for (const egg of [...EGGS].reverse()) {
    let bought = 0
    while (bought < 5 && p.cash >= egg.price * 3 && (eggs[egg.id] ?? 0) < 25) {
      if (!eggs[egg.id]) log(`opens a ${egg.name}`)
      eggs[egg.id] = (eggs[egg.id] ?? 0) + 1
      hatchEgg(p, egg.id, rand)
      bought += 1
      t += 2
    }
    if (bought) break
  }
  bestTeam(p)
  if (atCap(p)) {
    applyRebirth(p)
    p.tutorialStep = 99
    const cart = CARTS.find((c) => c.rebirths === p.rebirths)
    log(`rebirth ${p.rebirths}${cart ? `, opens the x${cart.mult} cart` : ''}`)
  } else if (guideDone(p) || p.rices.length > 1) {
    for (let s = 0; s < PLAYER.train && !atCap(p); s += TRAIN_INTERVAL) {
      applyTrain(p, powerPerPush(p, bestCart(p), 0) * PLAYER.bubbles)
      t += TRAIN_INTERVAL
    }
    t += PLAYER.gym
  }
}
addXp(p, 0)
log('the end')
