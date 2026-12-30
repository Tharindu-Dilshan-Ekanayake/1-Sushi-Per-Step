import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three'

import { STYLE } from '../materials'
import { PALETTE } from '../sceneStyle'

/** Little things the lobby and the track are dressed with. */

const { SMOOTH, STUDS, GLOW } = STYLE

/** Templates: shared by every prop made from them, never drawn themselves. */
export const BALL = new SphereGeometry(1, 10, 7)
export const DISC = new CylinderGeometry(1, 1, 1, 14)
const BOWL = new CylinderGeometry(1, 0.7, 1, 14)
const RING = new TorusGeometry(1, 0.42, 6, 12, Math.PI * 1.35)

/** A tree of blocks, `s` times as big; pink ones are cherries in bloom. */
export function tree(set, x, base, z, s = 1, pink = false) {
  const [leaf, dark] = pink ? [PALETTE.blossom, PALETTE.blossomDark] : [PALETTE.leaf, PALETTE.leafDark]
  set.addOn(x, base, z, 1.3 * s, 3 * s, 1.3 * s, PALETTE.trunk)
  set.addOn(x, base + 2.6 * s, z, 4.8 * s, 2.7 * s, 4.8 * s, leaf)
  set.addOn(x + 0.3 * s, base + 5.3 * s, z, 3.3 * s, 1.7 * s, 3.3 * s, dark)
  set.addOn(x, base + 7 * s, z, 1.7 * s, 0.9 * s, 1.7 * s, leaf)
}

/** A wall along x or z from (x0, z0) to (x1, z1), `h` high, with grass along the top. */
export function wall(set, x0, x1, z0, z1, h) {
  const x = (x0 + x1) / 2
  const z = (z0 + z1) / 2
  const w = x1 - x0
  const d = z1 - z0
  set.addOn(x, -0.5, z, w, h + 0.5, d, PALETTE.wall, STYLE.CHECKER)
  set.addOn(x, h, z, w + (w > d ? 0 : 0.8), 0.8, d + (d > w ? 0 : 0.8), PALETTE.lip)
}

/** A paper lantern on a post. */
export function lantern(set, x, z, base = 0) {
  set.addOn(x, base, z, 0.9, 0.5, 0.9, PALETTE.stone)
  set.addOn(x, base + 0.5, z, 0.3, 3.4, 0.3, PALETTE.dark, SMOOTH)
  set.addOn(x, base + 3.9, z, 1.1, 1.3, 1.1, '#ffe9a8', GLOW)
  set.addOn(x, base + 5.2, z, 1.5, 0.3, 1.5, PALETTE.dark, SMOOTH)
}

/** A bowl for rice, on (x, z) at `y`. */
export function bowl(props, x, y, z) {
  props.add(BOWL, { position: [x, y + 0.55, z], scale: [1.75, 1.1, 1.75], color: '#e59a35' })
  props.add(DISC, { position: [x, y + 1.06, z], scale: [1.62, 0.12, 1.62], color: '#b86c1f' })
}

/** A piece of nigiri `s` big, turned by `yaw`: `top` on rice, with `stripes` across it and maybe a belt of seaweed. */
export function nigiri(set, x, z, s, yaw, { top, stripes, belt }, base = 0) {
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  const put = (dx, y, dz, w, h, d, color, style = SMOOTH, tilt = 0) =>
    set.add(x + (dx * cos + dz * sin) * s, base + y * s, z + (-dx * sin + dz * cos) * s, w * s, h * s, d * s, color, style, yaw, 0, tilt)
  put(0, 0.62, 0, 3.6, 1.24, 1.9, '#fffaf0', STUDS)
  put(0, 1.56, 0, 4.2, 0.62, 2.15, top)
  put(2.1, 1.24, 0, 0.42, 0.9, 2.1, top)
  put(-2.1, 1.24, 0, 0.42, 0.9, 2.1, top)
  if (stripes) for (const dx of [-1.4, -0.5, 0.4, 1.3]) put(dx, 1.62, 0, 0.2, 0.6, 2.22, stripes)
  if (belt) put(0, 0.98, 0, 0.8, 1.98, 2.3, PALETTE.nori)
}

/** A slice of cucumber standing up, `s` in radius. */
function cucumber(props, x, z, s, yaw) {
  const lean = Math.PI / 2
  props.add(DISC, { position: [x, s, z], rotation: [lean, 0, yaw], scale: [s, s * 0.55, s], color: '#2c9a34' })
  props.add(DISC, { position: [x, s, z], rotation: [lean, 0, yaw], scale: [s * 0.86, s * 0.6, s * 0.86], color: '#d9f5b0' })
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2
    const across = Math.cos(a) * s * 0.42
    props.box(x + across * cos, s + Math.sin(a) * s * 0.42, z + across * sin, s * 0.16, s * 0.16, s * 0.66, '#9fd06a', SMOOTH, [0, -yaw, a])
  }
}

/** A crab stick lying down, one end cut open. */
function crabStick(set, x, z, s, yaw) {
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  const put = (dx, y, w, h, d, color) => set.add(x + dx * cos * s, y * s, z - dx * sin * s, w * s, h * s, d * s, color, SMOOTH, yaw)
  put(0, 0.9, 4.6, 1.8, 1.8, '#f0283c')
  put(2.34, 0.9, 0.12, 1.6, 1.6, '#ffe9e6')
  put(-2.34, 0.9, 0.12, 1.6, 1.6, '#ffe9e6')
  for (const dx of [-1.5, -0.4, 0.7, 1.7]) put(dx, 0.92, 0.16, 1.84, 1.86, '#ff8d8d')
}

/** Half an avocado, its stone looking at you. */
function avocado(props, x, z, s, yaw) {
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  props.add(BALL, { position: [x, s * 1.1, z], rotation: [0, yaw, 0], scale: [s, s * 1.3, s * 0.62], color: '#2f6b2a' })
  props.add(DISC, { position: [x + sin * s * 0.36, s * 1.1, z + cos * s * 0.36], rotation: [Math.PI / 2, 0, -yaw], scale: [s * 0.84, s * 0.5, s * 1.08], color: '#d8ec7a' })
  props.add(BALL, { position: [x + sin * s * 0.6, s * 0.9, z + cos * s * 0.6], scale: s * 0.42, color: '#8a4f24' })
}

function shrimp(props, x, z, s, yaw) {
  props.add(RING, { position: [x, s * 0.75, z], rotation: [0, yaw, 0.2], scale: s, color: '#ff8a5c' })
  props.add(RING, { position: [x, s * 0.75, z], rotation: [0, yaw, 0.45], scale: [s * 0.94, s * 0.94, s * 1.12], color: '#ffd9c8' })
}

/** Gunkan: a boat of seaweed full of golden roe. */
function gunkan(set, props, x, z, s, yaw) {
  set.add(x, s * 0.8, z, s * 3, s * 1.6, s * 1.9, PALETTE.nori, SMOOTH, yaw)
  set.add(x, s * 1.5, z, s * 2.7, s * 0.4, s * 1.6, '#fffaf0', SMOOTH, yaw)
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  for (let i = 0; i < 8; i += 1) {
    const dx = ((i % 4) - 1.5) * 0.66 * s
    const dz = (i < 4 ? -0.38 : 0.38) * s
    props.add(BALL, { position: [x + dx * cos + dz * sin, s * 1.85, z - dx * sin + dz * cos], scale: s * 0.42, color: i % 3 ? '#ffb41f' : '#ffd95c', style: i % 3 ? SMOOTH : GLOW })
  }
}

/** The food of each zone (balance.js ZONES), `s` big: which of these it is, and in what colours. */
export const FOOD = {
  cucumber: (set, props, x, z, s, yaw) => cucumber(props, x, z, s * 1.25, yaw),
  crab: (set, props, x, z, s, yaw) => crabStick(set, x, z, s, yaw),
  tamago: (set, props, x, z, s, yaw) => nigiri(set, x, z, s, yaw, { top: '#ffd62e', belt: true }),
  avocado: (set, props, x, z, s, yaw) => avocado(props, x, z, s * 1.3, yaw),
  salmon: (set, props, x, z, s, yaw) => nigiri(set, x, z, s, yaw, { top: '#ff8142', stripes: '#ffd0ae' }),
  shrimp: (set, props, x, z, s, yaw) => shrimp(props, x, z, s * 1.4, yaw),
  unagi: (set, props, x, z, s, yaw) => nigiri(set, x, z, s, yaw, { top: '#8a4a1e', stripes: '#5e2e10', belt: true }),
  tuna: (set, props, x, z, s, yaw) => nigiri(set, x, z, s, yaw, { top: '#d8243f', stripes: '#f27a8a' }),
  wagyu: (set, props, x, z, s, yaw) => nigiri(set, x, z, s, yaw, { top: '#c23c50', stripes: '#ffdfe0' }),
  caviar: (set, props, x, z, s, yaw) => gunkan(set, props, x, z, s, yaw),
}
