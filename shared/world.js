import { CARTS, EGGS, RICES, ZONE_METRES, ZONES } from './balance.js'

/**
 * Where everything is, for the server's checks and the client's drawing alike. Metres; x is
 * east, z is south, and the track runs off north (-z). Everyone walks on y = 0, but for the
 * treadmills (groundAt).
 */

export const LOBBY = { minX: -47, maxX: 47, minZ: -42, maxZ: 45, wall: 9 }
export const SPAWN = { x: 0, y: 0, z: 29.5 }
/** The rice you roll. */
export const FIELD = { minX: -19, maxX: 19, minZ: -14, maxZ: 26 }
/** The yellow mat; past `line` you take aim. */
export const THROW = { minX: -18, maxX: 18, minZ: -41, maxZ: -27, line: -36 }

/** The track: half as wide as it's drawn, and how many metres here one of a throw's is. */
export const TRACK = { half: 20, z0: LOBBY.minZ, scale: 0.4, wall: 9 }
export const ZONE_LENGTH = ZONE_METRES * TRACK.scale
/** Where a throw of `metres` is along the track. */
export const trackZ = (metres) => TRACK.z0 - metres * TRACK.scale
export const TRACK_END = trackZ(ZONE_METRES * ZONES.length)

/** The rice shelves, four to a row, each row higher than the one before it. */
export const STAND = { size: 4.2, heights: [0.9, 2.5, 4.1] }
export const RICE_STANDS = RICES.map((_, i) => ({ x: -27 - Math.floor(i / 4) * 6.8, z: -17 + (i % 4) * 8, h: STAND.heights[Math.floor(i / 4)] }))

export const EGG_STANDS = EGGS.map((_, i) => ({ x: -39.5, z: 17.5 + i * 7, h: 1.1 }))
export const EGG_SIZE = 3.6

/** The gym: a lane for each cart, this wide. You push from its west end, facing east. */
export const LANE = 10.7
export const GYM = { x: 30.6, minX: 26, maxX: 44, width: 9.2 }
export const cartZ = (index) => -25.25 + index * LANE
/** The lane nearest to z; there may be no such cart. (Never -0.) */
export const laneAt = (z) => Math.round((z - cartZ(0)) / LANE) + 0
/**
 * Room for everybody in the room at one cart: three at its handle, and two rows behind them who
 * help. Where each stands, from GYM.x and the middle of the lane.
 */
export const PLACE_GAP = 2.4
const ROWS = [[0, -PLACE_GAP, PLACE_GAP], [-1.05, 1.05, -3.1, 3.1], [0, -PLACE_GAP, PLACE_GAP]]
export const PLACES = ROWS.flatMap((row, i) => row.map((z) => ({ row: i, x: -1.55 * i, z })))
/** The treadmills climb from x = `from` to `to`, by `slope` a metre. */
export const RAMP = { from: 27.4, to: 44, slope: 0.27, half: 4.65 }
/** How high the floor is at (x, z): 0, but for the treadmills. */
export function groundAt(x, z) {
  if (x <= RAMP.from || x >= RAMP.to) return 0
  const i = laneAt(z)
  return i >= 0 && i < CARTS.length && Math.abs(z - cartZ(i)) <= RAMP.half ? (x - RAMP.from) * RAMP.slope : 0
}

export const BOARD = { w: 8.4, h: 9 }
export const LEADERBOARDS = [
  { id: 'cash', x: 13, z: 41.5, face: -1 },
  { id: 'rebirths', x: 0, z: 41.5, face: -1 },
  { id: 'playtime', x: -13, z: 41.5, face: -1 },
]
/** The gate over the start of the track. */
export const GATE = { x: 15.5, z: -41, r: 1.5 }

/** What you can't walk through, as boxes on the floor: { minX, maxX, minZ, maxZ }. */
const box = (x, z, w, d) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 })
export const SOLIDS = [
  ...RICE_STANDS.map((s) => box(s.x, s.z, STAND.size, STAND.size)),
  ...EGG_STANDS.map((s) => box(s.x, s.z, EGG_SIZE, EGG_SIZE)),
  ...LEADERBOARDS.map((b) => box(b.x, b.z, BOARD.w + 2.6, 3.4)),
  ...CARTS.map((_, i) => box(36.95, cartZ(i), 10.1, 8)),
  // The fences between the lanes.
  ...Array.from({ length: CARTS.length + 1 }, (_, i) => box(35, cartZ(i) - LANE / 2, 18, 0.5)),
  box(39, 38, 6, 6),
  ...[-1, 1].map((s) => box(s * GATE.x, GATE.z, GATE.r * 2, GATE.r * 2)),
]

export const inField = (x, z) => x > FIELD.minX && x < FIELD.maxX && z > FIELD.minZ && z < FIELD.maxZ
export const inThrowZone = (x, z, slack = 0) => x > THROW.minX - slack && x < THROW.maxX + slack && z < THROW.maxZ + slack
export const clampToWorld = (x, y, z) => ({
  x: Math.min(LOBBY.maxX - 0.7, Math.max(LOBBY.minX + 0.7, x)),
  y: Math.min(6, Math.max(0, y)),
  z: Math.min(LOBBY.maxZ - 0.7, Math.max(LOBBY.minZ + 0.7, z)),
})

const nearest = (list, x, z, reach) => {
  let best = -1
  let least = reach
  list.forEach((s, i) => {
    const d = Math.hypot(x - s.x, z - s.z)
    if (d < least) {
      least = d
      best = i
    }
  })
  return best
}
/** The shelf, or the egg, you're standing at, or -1. */
export const standAt = (x, z, slack = 0) => nearest(RICE_STANDS, x, z, 4.4 + slack)
export const eggAt = (x, z, slack = 0) => nearest(EGG_STANDS, x, z, 4.4 + slack)
/** The cart whose handle you're at, or -1. */
export function cartAt(x, z, slack = 0) {
  if (x < GYM.minX - slack || x > GYM.x + 2.6 + slack) return -1
  const i = laneAt(z)
  return i >= 0 && i < CARTS.length && Math.abs(z - cartZ(i)) < GYM.width / 2 + slack ? i : -1
}
