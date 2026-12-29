import { CARTS, EGGS, RICES, ZONES } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { BOARD, cartZ, EGG_SIZE, EGG_STANDS, FIELD, GATE, LANE, LEADERBOARDS, LOBBY, RAMP, RICE_STANDS, STAND, THROW, TRACK } from '@shared/world'

import { toColor } from '../blocks'
import { STYLE } from '../materials'
import { PALETTE } from '../sceneStyle'
import { ICONS } from '../text/glyphs'
import { pave } from './paving'
import { BALL, bowl, DISC, lantern, nigiri, tree, wall } from './shapes'

const { SMOOTH, GLOW, BELT, STRIPES } = STYLE

/** A deeper shade of `color`. */
const toDark = (color) => `#${toColor(color).clone().multiplyScalar(0.55).getHexString()}`

/** Width of the white kerb round the field, and of the paths. */
const KERB = 0.7
/** Off what it lies on (m): anything flat. */
const PROUD = 0.05

export const BOARD_LOOKS = {
  cash: { title: 'Most Cash', frame: '#4ee03a', face: '#1f9a35', trim: '#17802a' },
  rebirths: { title: 'Most Rebirths', frame: '#ff5a6a', face: '#c4213f', trim: '#a01532' },
  playtime: { title: 'Most Playtime', frame: '#24a8ff', face: '#1573d8', trim: '#0f58b0' },
}

/** The ground, all of it but the field: that's RiceField.jsx. */
function ground() {
  const { minX, maxX, minZ, maxZ } = LOBBY
  const shop = [-45, -23.6, -20.5, 10.5]
  const gym = [24.6, 45.4, cartZ(0) - LANE / 2 - 0.5, cartZ(CARTS.length - 1) + LANE / 2 + 0.5]
  const eggs = [-42.4, -36, EGG_STANDS[0].z - 3, EGG_STANDS[EGG_STANDS.length - 1].z + 3]
  const kerb = ([x0, x1, z0, z1]) => [x0 - KERB, x1 + KERB, z0 - KERB, z1 + KERB]
  const field = [FIELD.minX, FIELD.maxX, FIELD.minZ, FIELD.maxZ]
  const mat = [THROW.minX, THROW.maxX, THROW.minZ, THROW.maxZ]
  return pave(
    [minX, maxX, minZ, maxZ],
    [
      { at: [minX, maxX, minZ, maxZ], color: PALETTE.lawn, style: STYLE.LAWN },
      // Red carpets from the field to the shop and the gym.
      { at: [shop[1], FIELD.minX, -5, -1], color: PALETTE.red },
      { at: [FIELD.maxX, gym[0], -5, -1], color: PALETTE.red },
      { at: [-3, 3, FIELD.maxZ, 39], color: PALETTE.path },
      { at: kerb(shop), color: PALETTE.gold },
      { at: shop, color: PALETTE.terracotta },
      { at: kerb(gym), color: PALETTE.gold },
      { at: gym, color: PALETTE.gym },
      { at: kerb(eggs), color: PALETTE.path },
      { at: eggs, color: PALETTE.stone },
      { at: kerb(mat), color: PALETTE.path },
      { at: mat, color: PALETTE.mat },
      { at: kerb(field), color: PALETTE.path },
      { at: field, hole: true },
    ],
  )
}

/** Red and white squares along the edges of the mat, and the line itself. */
function mat(set, text) {
  const n = 18
  const w = (THROW.maxX - THROW.minX) / n
  for (let i = 0; i < n; i += 1) {
    const x = THROW.minX + (i + 0.5) * w
    for (const row of [0, 1]) set.add(x, PROUD / 2, THROW.line - 0.45 + row * 0.9, w, PROUD, 0.9, (i + row) % 2 ? '#ffffff' : PALETTE.red, SMOOTH)
  }
  text.flat({ at: [0, 0.06, -31.2], up: [0, 0, -1], lines: [{ text: 'THROW ZONE', size: 5.6 }], maxWidth: 33 })
  text.flat({ at: [0, 0.06, -38.8], up: [0, 0, -1], lines: [{ text: 'THROW!  THROW!  THROW!', size: 1.7, fill: '#fff27a' }] })
}

/** The red gate over the start of the track. */
function gate(props, text) {
  const { x, z, r } = GATE
  for (const s of [-1, 1]) {
    props.add(DISC, { position: [s * x, 0.7, z], scale: [r, 1.4, r], color: PALETTE.dark })
    props.add(DISC, { position: [s * x, 8, z], scale: [r * 0.72, 14, r * 0.72], color: PALETTE.red })
  }
  props.box(0, 11.4, z, x * 2 + 3, 1.1, 1.1, PALETTE.red, SMOOTH)
  props.box(0, 14.6, z, x * 2 + 6, 1.3, 1.6, PALETTE.red, SMOOTH)
  props.box(0, 15.55, z, x * 2 + 7.5, 0.6, 2, PALETTE.dark, SMOOTH)
  for (const s of [-1, 1]) props.box(s * (x + 3.7), 15.5, z, 1.7, 1.5, 2.05, PALETTE.dark, SMOOTH, [0, 0, s * 0.25])
  props.box(0, 13, z + 0.2, 13, 2.6, 0.9, PALETTE.dark, SMOOTH)
  props.box(0, 13, z + 0.3, 12.4, 2, 0.9, '#fff3d6', SMOOTH)
  text.flat({ at: [0, 13, z + 0.82], lines: [{ text: 'SUSHI TRACK', size: 1.7, fill: '#ff5a4a' }] })
}

/** The rice shop: a shelf each, a bowl on it (its rice is in Rolls.jsx). */
function shop(set, props, text) {
  const s = STAND.size
  RICE_STANDS.forEach(({ x, z, h }, i) => {
    set.addOn(x, 0, z, s, h - 0.35, s, PALETTE.wood)
    set.addOn(x, h - 0.35, z, s - 0.7, 0.35, s - 0.7, PALETTE.slate, SMOOTH)
    bowl(props, x, h, z)
    const rice = RICES[i]
    text.billboard({
      at: [x, h + 4.15, z],
      // Only the shelves near you: the rows would write over each other.
      fade: 25,
      lines: [
        { text: rice.name.toUpperCase(), size: 0.92, fill: rice.id === 'black' ? '#c27af0' : rice.color },
        { text: `+${formatNumber(rice.add)} RICE`, size: 0.82, fill: '#ffe53b' },
      ],
    })
  })
  // Steps from one row up to the next, and the shop's own front along the wall.
  set.addOn(-46.2, 0, -5, 1.2, 8.4, 31, '#fff3d6', STRIPES)
  set.addOn(-45.6, 8.2, -5, 3.4, 0.7, 33, PALETTE.red)
  for (const z of [-20.6, 10.6]) set.addOn(-44.6, 0, z, 0.9, 8.2, 0.9, PALETTE.red, SMOOTH)
  text.flat({ at: [-43.8, 10.4, -5], right: [0, 0, -1], lines: [{ text: 'RICE SHOP', size: 3.4, fill: '#ff6a5a' }] })
}

/** Which way a shelf's sign faces, leaning back on its front. */
const SIGN = { right: [0, 0, -1], up: [0, 1, 0] }

function eggs(set, props, text) {
  EGG_STANDS.forEach(({ x, z, h }, i) => {
    const egg = EGGS[i]
    set.addOn(x, 0, z, EGG_SIZE, h - 0.3, EGG_SIZE, PALETTE.slate)
    set.addOn(x, h - 0.3, z, EGG_SIZE - 0.7, 0.3, EGG_SIZE - 0.7, egg.spot, GLOW)
    props.add(BALL, { position: [x, h + 1.45, z], scale: [1.12, 1.45, 1.12], color: egg.color })
    for (let k = 0; k < 7; k += 1) {
      const a = k * 2.4
      const up = -0.7 + k * 0.22
      const out = Math.sqrt(Math.max(0, 1 - up * up)) * 0.98
      props.add(BALL, { position: [x + Math.cos(a) * out * 1.12, h + 1.45 + up * 1.45, z + Math.sin(a) * out * 1.12], scale: 0.24, color: egg.spot })
    }
    text.billboard({
      at: [x, h + 4.05, z],
      fade: 46,
      lines: [
        { text: egg.name, size: 0.85, fill: egg.id === 'rice' ? '#ffffff' : egg.color },
        { text: `$${formatNumber(egg.price)}`, size: 0.85, fill: '#8dff5c' },
      ],
    })
  })
  text.flat({ at: [-45.9, 7, 28], right: [0, 0, -1], lines: [{ text: 'PET EGGS', size: 3, fill: '#ff8df0' }] })
}

const TILT = Math.atan(RAMP.slope)
const LONG = (RAMP.to - RAMP.from) / Math.cos(TILT)
/** A slab along the treadmills' slope: its top `up` over the ramp, `h` thick and `d` wide, at `z`. */
function slope(set, z, up, h, d, color, style) {
  const x = (RAMP.from + RAMP.to) / 2
  const y = (x - RAMP.from) * RAMP.slope + up
  set.add(x + (Math.sin(TILT) * h) / 2, y - (Math.cos(TILT) * h) / 2, z, LONG, h, d, color, style, 0, 0, TILT)
}

/** The gym: six treadmills up to the wall. Their carts are in Gym.jsx: they change as you go. */
function gym(set, text) {
  const last = CARTS.length - 1
  const top = (RAMP.to - RAMP.from) * RAMP.slope
  CARTS.forEach((cart, i) => {
    const z = cartZ(i)
    slope(set, z, 0, 0.5, LANE - 2.3, cart.color, BELT)
    for (const s of [-1, 1]) {
      slope(set, z + s * (LANE / 2 - 0.9), 0.3, 0.9, 0.7, '#ffffff', SMOOTH)
      // A lamp on a red post at each corner.
      set.addOn(26.7, 0, z + s * (LANE / 2 - 0.65), 0.75, 2.3, 0.75, '#7a1722', SMOOTH)
      set.addOn(26.7, 2.3, z + s * (LANE / 2 - 0.65), 0.6, 0.65, 0.6, '#fff0b8', GLOW)
    }
    // The roller at the top.
    set.addOn(44.5, 0, z, 1.5, top + 0.75, LANE - 1.3, toDark(cart.color))
  })
  for (let i = 0; i <= last + 1; i += 1) slope(set, cartZ(i) - LANE / 2, 0.75, 5.4, 1.2, '#39408a', SMOOTH)
  // The wall behind: white, with a red beam along it.
  const middle = (cartZ(0) + cartZ(last)) / 2
  const long = cartZ(last) - cartZ(0) + LANE + 1.2
  set.addOn(46.6, 0, middle, 0.9, 7.6, long, '#f3f1ee')
  set.addOn(46.4, 7.6, middle, 1.5, 0.8, long + 1, '#8e1c2a', SMOOTH)
  text.flat({ at: [45.9, 10.7, middle], right: [0, 0, 1], lines: [{ text: 'TRAINING', size: 3.8, fill: '#ffb84d' }] })
}

/** The boss of the place: a very big salmon nigiri, very pleased with itself. */
function mascot(set, props) {
  const [x, z] = [39, 38]
  set.addOn(x, 0, z, 7, 1.2, 6, PALETTE.wood)
  set.addOn(x, 1.2, z, 6, 0.4, 5.2, PALETTE.gold)
  const yaw = Math.PI * 0.25
  nigiri(set, x, z, 1.55, -yaw, { top: '#ff8142', stripes: '#ffd0ae', belt: false }, 1.6)
  // Its face looks to where you arrive, north-west.
  const nx = -Math.sin(yaw)
  const nz = -Math.cos(yaw)
  const face = (across, y, out, size, color) => props.add(BALL, { position: [x + nx * out - nz * across, y, z + nz * out + nx * across], scale: size, color })
  for (const s of [-1, 1]) {
    face(s * 0.95, 2.75, 1.5, 0.34, PALETTE.dark)
    face(s * 0.88, 2.88, 1.78, 0.11, '#ffffff')
    face(s * 1.65, 2.35, 1.42, 0.24, '#ff9db0')
  }
  face(0, 2.35, 1.5, 0.2, '#c4213f')
}

function boards(set) {
  for (const { id, x, z, face } of LEADERBOARDS) {
    const look = BOARD_LOOKS[id]
    set.addOn(x, 0, z, BOARD.w + 2.6, 0.9, 3.4, look.frame)
    set.addOn(x, 0.9, z, BOARD.w + 1.4, 0.7, 2.5, look.trim)
    set.addOn(x, 1.6, z, BOARD.w + 0.8, BOARD.h + 0.7, 1.1, look.frame)
    set.add(x, 1.95 + BOARD.h / 2, z + face * 0.56, BOARD.w, BOARD.h, 0.06, look.face, SMOOTH)
    set.addOn(x, 2.3 + BOARD.h, z, BOARD.w + 2, 0.8, 1.7, look.trim)
    set.addOn(x, 3.1 + BOARD.h, z, BOARD.w + 1.2, 0.5, 1.4, look.frame)
  }
}

function walls(set) {
  const { minX, maxX, minZ, maxZ, wall: h } = LOBBY
  const t = 2
  wall(set, minX - t, minX, minZ - t, maxZ + t, h)
  wall(set, maxX, maxX + t, minZ - t, maxZ + t, h)
  wall(set, minX, maxX, maxZ, maxZ + t, h)
  // Either side of the track.
  wall(set, minX, -TRACK.half, minZ - t, minZ, h)
  wall(set, TRACK.half, maxX, minZ - t, minZ, h)
  // The hill behind them.
  const top = h - 1.5
  const spots = [-40, -27, -13, 1, 16, 29, 42]
  spots.forEach((z, i) => {
    tree(set, minX - 6, top - 3, z, 1.25 + (i % 3) * 0.2, i % 3 === 1)
    tree(set, maxX + 6, top - 3, z + 3, 1.25 + ((i + 1) % 3) * 0.2, i % 3 === 2)
  })
  ;[-36, -20, -5, 10, 25, 38].forEach((x, i) => tree(set, x, top - 3, maxZ + 6, 1.3 + (i % 2) * 0.25, i % 2 === 0))
  // And a few down in the yard.
  for (const [x, z, s, pink] of [[-24, 40, 1, true], [24, 38, 1, true], [-29, 30, 0.8, false], [-26, -34, 1, false], [27, -36.6, 1, true], [-41, -33, 1.1, true], [41, -33, 1.1, false]]) tree(set, x, 0, z, s, pink)
  for (const [x, z] of [[-21.6, 31], [21.6, 31], [-21.6, -25], [21.6, -35], [-8, 38], [8, 38]]) lantern(set, x, z)
}

/**
 * The lobby: boxes into `set`, round things into `props`, words that never change into
 * `text`. Returns the ground, a geometry of its own.
 */
export function buildLobby(set, props, text) {
  walls(set)
  mat(set, text)
  gate(props, text)
  shop(set, props, text)
  eggs(set, props, text)
  gym(set, text)
  mascot(set, props)
  boards(set)
  text.billboard({ at: [-11, 12, -78], fade: 0, lines: [{ text: `${ZONES[0].name} x${ZONES[0].mult}`, size: 4.6, fill: '#c9ff8a' }] })
  return ground()
}

/** What the signs say about you: which rice is yours, and which carts are open. */
export function buildSigns(text, { rices, using, rebirths }) {
  RICE_STANDS.forEach(({ x, z, h }, i) => {
    const rice = RICES[i]
    const line = rice.id === using ? { text: `${ICONS.check}ROLLING`, fill: '#a8ff5c' } : rices.includes(rice.id) ? { text: 'OWNED', fill: '#ffffff' } : { text: `$${formatNumber(rice.price)}`, fill: '#8dff5c' }
    // On the front of the shelf where there's room for it, else over the edge of the bowl.
    text.flat({ ...SIGN, at: [x + STAND.size / 2 + PROUD, Math.max(0.5, (h - 0.35) / 2), z], lines: [{ ...line, size: Math.min(1.05, h * 0.85) }], maxWidth: 3.8 })
  })
  CARTS.forEach((cart, i) => {
    const open = cart.rebirths <= rebirths
    text.billboard({
      at: [32.7, 7.4, cartZ(i)],
      fade: 60,
      lines: [
        { parts: [{ text: ICONS.rebirth }, { text: ` ${cart.rebirths}` }], size: 0.95 },
        { text: open ? 'UNLOCKED' : 'LOCKED', size: 0.85, fill: open ? '#6df04a' : '#ff4a5e' },
        { text: `${cart.mult}x POWER`, size: 1.25, fill: '#ffffff' },
      ],
    })
  })
}
