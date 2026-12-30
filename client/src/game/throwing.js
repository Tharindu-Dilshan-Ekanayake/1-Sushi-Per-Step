import { PERFECT, rollRadius } from '@shared/balance'
import { THROW, trackZ } from '@shared/world'

import { sfx } from '../audio/sfx'
import { actions } from '../net/actions'
import { getGame } from '../store/game'
import { fadeThrough } from '../ui/fade'
import { ARRIVED, EATEN, PAID, RICH_COMES } from './actors/customers'
import { SHOWS, startShow } from './cutscenes'
import { playEmote } from './emotes'
import { burst } from './fx/fxQueue'
import { placePlayer, runtime } from './runtime'

/**
 * A throw, from the line to the customers: the meter, the film a PERFECT one gets
 * (cutscenes.js), the flight down the track, the feast and home again. Its steps live in `runtime.flight`, moved on every frame by `stepFlight`;
 * the 10 Hz ticker tells the UI (`syncFlight`).
 */

/** How quickly the meter swings (rad/s). */
const SWING = 4.3
/** No answer from the server in this long: never mind (s). */
const PATIENCE = 3.5
const FEAST = 3.1
/** With the rich man there. */
const RICH_FEAST = 5
/** How many times as fast it goes once you tap. */
const HURRY = 2.6
/** Its three hops: until when, and how high against the first. */
const HOPS = [[0.36, 1], [0.6, 0.38], [0.77, 0.12]]

const { flight } = runtime

/** Up to the line with a sushi. */
export function takeAim() {
  flight.phase = 'aim'
  flight.age = 0
  flight.perfect = false
  flight.show = ''
  runtime.player.armed = false
}
export function dropAim() {
  if (flight.phase === 'aim') flight.phase = ''
}

/** How well the meter would be stopped now: 1 in the middle, 0 at its ends. */
export const timingNow = () => 1 - Math.abs(2 * flight.meter - 1)

/** The tap: off it goes. A tap while it flies hurries it along, and one in the film goes to its end. */
export function throwNow() {
  if (flight.phase === 'fly') flight.hurry = HURRY
  if (flight.phase === 'show') skipShow()
  if (flight.phase !== 'aim') return
  const timing = timingNow()
  flight.phase = 'wait'
  flight.age = 0
  flight.perfect = timing >= PERFECT
  if (flight.perfect) {
    sfx.perfect()
    getGame().setFlight({ phase: 'wait', perfect: true })
  }
  actions.throw(timing)
}

function skipShow() {
  const to = SHOWS[flight.show].hit - 0.12
  if (flight.age < 0.5 || flight.age >= to) return
  flight.age = to
  const { cues } = SHOWS[flight.show]
  while (flight.cue < cues.length && cues[flight.cue][0] < to) flight.cue += 1
}

/** The server's word on it. */
export function thrown(result) {
  const { avatar } = runtime
  const { roll } = avatar
  const r = rollRadius(result.rice)
  Object.assign(flight, { age: 0, result, using: result.using, r, full: r, metres: 0, x: roll.x, y: roll.y, z: roll.z, spin: roll.spin, cue: 0 })
  roll.rice = 0
  roll.r = 0
  if (flight.perfect) {
    flight.phase = 'show'
    startShow()
  } else launch()
  getGame().setFlight(shown())
}

/** What the UI needs to know of it. */
const shown = () => ({ ...flight.result, phase: flight.phase, perfect: flight.perfect, show: flight.show })

/** Off down the track, from wherever it is. */
function launch() {
  const { z, r, result } = flight
  Object.assign(flight, {
    phase: 'fly', age: 0, using: result.using, hurry: 1, hops: 0, high: flight.y - r,
    x0: flight.x, z0: z, z1: Math.min(z - 2, trackZ(result.metres)),
    seconds: Math.min(5.5, 1.6 + (result.metres / 150) * 0.55),
  })
  sfx.throwIt()
}

/** One frame of it. Returns true while it has you standing there. */
export function stepFlight(dt) {
  if (!flight.phase) return false
  flight.age += dt * (flight.phase === 'fly' ? flight.hurry : 1)
  const { age } = flight
  switch (flight.phase) {
    case 'aim':
      flight.meter = 0.5 + 0.5 * Math.sin(age * SWING - Math.PI / 2)
      break
    case 'wait':
      if (age > PATIENCE) flight.phase = ''
      break
    case 'show': {
      const { cues, over } = SHOWS[flight.show]
      while (flight.cue < cues.length && cues[flight.cue][0] <= age) {
        sfx[cues[flight.cue][1]]()
        flight.cue += 1
      }
      if (age >= over) launch()
      break
    }
    case 'fly': {
      const u = Math.min(1, age / flight.seconds)
      const gone = 1 - (1 - u) ** 2.2
      const z = flight.z0 + (flight.z1 - flight.z0) * gone
      flight.spin += (flight.z - z) / flight.r
      flight.z = z
      // To the middle of the track, clear of the food along its sides.
      const over = Math.min(1, u * 3)
      flight.x = flight.x0 * (1 - over * over * (3 - 2 * over))
      flight.metres = flight.result.metres * gone
      let y = 0
      let from = 0
      for (let i = 0; i < HOPS.length; i += 1) {
        const [to, high] = HOPS[i]
        if (u < to) {
          const k = (u - from) / (to - from)
          y = 4 * k * (1 - k) * high * (3.5 + flight.r * 0.9) + (i === 0 ? flight.high * (1 - k) : 0)
          break
        }
        from = to
        if (flight.hops <= i) {
          flight.hops = i + 1
          sfx.bounce(high)
        }
      }
      flight.y = flight.r + y
      if (u >= 1) {
        flight.phase = 'feast'
        flight.age = 0
        flight.cue = 0
      }
      break
    }
    case 'feast': {
      const left = Math.max(0, 1 - Math.max(0, age - ARRIVED) / (EATEN - ARRIVED))
      if (flight.r > 0 && left === 0) sfx.yum()
      flight.r = flight.full * left
      flight.y = flight.r
      if (left > 0 && age > ARRIVED) sfx.munch(left)
      if (flight.result.rich && flight.cue === 0 && age > RICH_COMES + 0.15) {
        flight.cue = 1
        sfx.perfect()
      }
      if (flight.cue === 1 && age > PAID) {
        flight.cue = 2
        sfx.cash()
        sfx.coins(12)
        burst({ x: flight.x + 2, y: 3, z: flight.z + 2, count: 44, palette: 'gold', speed: 8 })
      }
      if (age > (flight.result.rich ? RICH_FEAST : FEAST)) flight.phase = 'back'
      break
    }
    default:
  }
  return flight.phase !== 'aim'
}

/** Tells the UI how far along it is, and does what goes with it. Ten times a second. */
export function syncFlight() {
  const game = getGame()
  if ((game.flight?.phase ?? '') === flight.phase) return
  if (!flight.phase) {
    game.setFlight(null)
    return
  }
  game.setFlight(shown())
  if (flight.phase === 'feast') {
    sfx.cash()
    burst({ x: flight.x, y: 2, z: flight.z, count: 44, palette: 'gold', speed: 7 })
    if (flight.result.record) sfx.reveal()
  } else if (flight.phase === 'back') fadeThrough(home)
}

/** Back on the mat, a step from the line. */
function home() {
  const { player, camera } = runtime
  flight.phase = ''
  flight.show = ''
  flight.r = 0
  camera.yaw = 0
  camera.pitch = 0.34
  placePlayer(player.mover.x, 0, THROW.line + 3.2)
  player.armed = true
  getGame().setFlight(null)
  playEmote('dance', { ms: 1600, still: true, quiet: true })
}
