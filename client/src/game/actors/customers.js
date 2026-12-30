import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Euler, LatheGeometry, Matrix4, Quaternion, Vector2, Vector3 } from 'three'

import { RICES } from '@shared/balance'

import { FIRST, rollHalf } from '../avatar/avatars'
import { createToyInstances, PropBuilder, toColor } from '../blocks'
import { sharedMaterials } from '../materials'

/**
 * The hungry customers at the end of a throw: they come running, eat your sushi with both
 * hands and jump for joy, with bits of rice flying about. Two draw calls for the lot, and
 * only while there's a feast: one of blocks with their edges taken off, one of round heads.
 */

const MAX_PARTS = 215
const CRUMBS = 46
/** They're all there by now, and it's all gone by now (s into the feast). */
export const ARRIVED = 0.55
export const EATEN = 1.95
/** The rich man comes running from here on, is there by now, and has paid by now. */
export const RICH_COMES = 1.2
const RICH_HERE = 2.05
export const PAID = 2.55

const c = (value) => toColor(value)
const NAVY = c('#1d2f86')
const BROWN = c('#5d3a22')
const SLATE = c('#3a4156')
const SHOE = c('#f4f4f6')
const BELT = c('#22242e')
const MOUTH = c('#6e1424')
const NORI = c('#1f5a3c')
const RICE = c('#ffffff')
const TINTS = Object.fromEntries(RICES.map((r) => [r.id, c(r.color)]))
const SIDES = [-1, 1]

/** What's on their heads: boxes [x, y, z, w, h, d, colour] about the middle of the head. */
const mop = (color) => [[0, 0.27, -0.04, 0.78, 0.26, 0.76, c(color)], [0, 0.03, -0.3, 0.76, 0.52, 0.22, c(color)]]
const GUESTS = [
  { skin: '#ffcf4a', shirt: '#f0283c', legs: NAVY, hair: [[0, 0.27, -0.02, 0.76, 0.26, 0.76, c('#2f7df0')], [0, 0.2, 0.44, 0.62, 0.08, 0.36, c('#1d5fc4')]] },
  { skin: '#f7cfa6', shirt: '#2391f2', legs: SLATE, hair: [...mop('#7a4322'), [0.12, 0.34, 0.26, 0.5, 0.18, 0.2, c('#7a4322')]] },
  { skin: '#ffdcc2', shirt: '#f27bd8', legs: BROWN, hair: [...mop('#2c2430'), [0, 0.53, -0.1, 0.36, 0.32, 0.36, c('#2c2430')]] },
  { skin: '#8f5936', shirt: '#ffc91f', legs: NAVY, hair: [[0, 0.32, -0.06, 0.96, 0.46, 0.92, c('#241a18')], [0, 0.02, -0.32, 0.9, 0.4, 0.3, c('#241a18')]] },
  { skin: '#dfa274', shirt: '#2fcf62', legs: BROWN, hair: [[0, 0.3, -0.04, 0.74, 0.2, 0.74, c('#2a2024')], [0, 0.14, 0, 0.74, 0.13, 0.74, RICE], [0, 0.14, 0.36, 0.14, 0.14, 0.05, c('#e8273c')]] },
  { skin: '#f3bd92', shirt: '#9a5cf5', legs: SLATE, hair: [...mop('#ffb52e'), [0, 0.0, -0.52, 0.26, 0.62, 0.24, c('#ffb52e')]] },
].map((g) => ({ ...g, skin: c(g.skin), shirt: c(g.shirt) }))

/** The rich man: all in black but for his hatband, his tie and his money. */
const INK = c('#1b1b22')
const GOLD = c('#ffd21f')
const RICH_SKIN = c('#ffd9b0')
const MONEY = [c('#35c24a'), c('#239a3a'), c('#7fe08a'), GOLD]
const HAT = [[0, 0.32, 0, 1.02, 0.1, 1.02, INK], [0, 0.4, 0, 0.72, 0.14, 0.72, GOLD], [0, 0.66, 0, 0.7, 0.42, 0.7, INK], [0, 0.08, 0.34, 0.6, 0.17, 0.08, INK]]
const NOTES = 44

/** A unit box with its edges cut off: 44 triangles, and it catches the light like a toy. */
function softBox(cut = 0.09) {
  const h = 0.5
  const k = h - cut
  const spots = []
  /** The corner towards (sx, sy, sz), as the face across `axis` has it. */
  const corner = (axis, s) => new Vector3(...s.map((v, i) => v * (i === axis ? h : k)))
  const out = new Vector3()
  const a = new Vector3()
  const b = new Vector3()
  const triangle = (p, q, r) => {
    a.subVectors(q, p).cross(b.subVectors(r, p))
    const turned = a.dot(out.copy(p).add(q).add(r)) < 0
    spots.push(p, turned ? r : q, turned ? q : r)
  }
  const quad = (p, q, r, s) => {
    triangle(p, q, r)
    triangle(p, r, s)
  }
  const at = (axis, x, u, v) => {
    const s = [0, 0, 0]
    s[axis] = x
    s[(axis + 1) % 3] = u
    s[(axis + 2) % 3] = v
    return s
  }
  for (let axis = 0; axis < 3; axis += 1) {
    const next = (axis + 1) % 3
    for (const x of [-1, 1]) {
      quad(corner(axis, at(axis, x, -1, -1)), corner(axis, at(axis, x, 1, -1)), corner(axis, at(axis, x, 1, 1)), corner(axis, at(axis, x, -1, 1)))
      // The edge between this face and the next one round.
      for (const u of [-1, 1]) {
        const [one, two] = [at(axis, x, u, -1), at(axis, x, u, 1)]
        quad(corner(axis, one), corner(next, one), corner(next, two), corner(axis, two))
      }
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) triangle(corner(0, [x, y, z]), corner(1, [x, y, z]), corner(2, [x, y, z]))
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(spots.flatMap((p) => p.toArray())), 3))
  geometry.computeVertexNormals()
  return geometry
}

/** A round head with its eyes and cheeks on; white, so that a customer's skin colours it. */
function headGeometry() {
  const props = new PropBuilder()
  const round = new LatheGeometry([[0, -0.33], [0.25, -0.33], [0.34, -0.24], [0.34, 0.24], [0.25, 0.33], [0, 0.33]].map((p) => new Vector2(...p)), 14)
  props.add(round)
  round.dispose()
  for (const s of [-1, 1]) {
    props.box(s * 0.13, 0.07, 0.325, 0.075, 0.15, 0.05, '#16161c', 0)
    props.box(s * 0.225, -0.06, 0.262, 0.1, 0.06, 0.05, '#ff8a80', 0, [0, s * 0.7, 0])
  }
  return props.build()
}

/** The two meshes that are on screen (showCustomers). */
let parts = null
let heads = null
let n = 0

/** Makes the two meshes. In dev React does this twice and keeps one: showCustomers says which. */
export function createCustomers() {
  const { toy } = sharedMaterials()
  const props = new PropBuilder()
  const block = softBox()
  props.add(block)
  block.dispose()
  const meshes = [createToyInstances(props.build(), toy, MAX_PARTS), createToyInstances(headGeometry(), toy, GUESTS.length + 1)]
  for (const mesh of meshes) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.instanceColor.setUsage(DynamicDrawUsage)
    mesh.renderOrder = FIRST
  }
  return meshes
}

export function showCustomers(meshes) {
  ;[parts, heads] = meshes
}

export function disposeCustomers(meshes) {
  for (const mesh of meshes) {
    mesh.geometry.dispose()
    mesh.dispose()
  }
  if (parts === meshes[0]) parts = heads = null
}

const _body = new Matrix4()
const _top = new Matrix4()
const _head = new Matrix4()
const _limb = new Matrix4()
const _m = new Matrix4()
const _q = new Quaternion()
const _e = new Euler()
const _p = new Vector3()
const _s = new Vector3()
const _one = new Vector3(1, 1, 1)

/** `out` = `base`, moved to (x, y, z) and turned there. */
function joint(out, base, x, y, z, rx, ry = 0, rz = 0) {
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _one)
  out.multiplyMatrices(base, _m)
}

function part(base, x, y, z, w, h, d, color) {
  if (n >= MAX_PARTS) return
  _m.makeScale(w, h, d).setPosition(x, y, z).premultiply(base)
  parts.setMatrixAt(n, _m)
  parts.setColorAt(n, color)
  n += 1
}

const { sin, cos, abs, min, max, PI } = Math
const smooth = (from, to, x) => {
  const k = min(1, max(0, (x - from) / (to - from)))
  return k * k * (3 - 2 * k)
}
const mix = (a, b, k) => a + (b - a) * k
/** Always the same number from 0 to 1 for `i`. */
const chance = (i) => {
  const v = sin(i * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}

function guest(i, flight, time, shadow) {
  const look = GUESTS[i]
  const t = flight.age
  // All round it but for the side you look from.
  const angle = 1.1 + 0.95 + (i / (GUESTS.length - 1)) * (PI * 2 - 1.9)
  const late = i * 0.035
  const here = smooth(late, ARRIVED - 0.18 + late, t)
  const far = (1 - here) * 8
  // A step nearer as it gets smaller.
  const x = flight.x + cos(angle) * (max(2.9, rollHalf(flight.r) + 1.75) + far)
  const z = flight.z + sin(angle) * (max(2.7, flight.r + 1.45) + far)

  const run = 1 - smooth(0.8, 1, here)
  const joy = smooth(EATEN - 0.1 + late, EATEN + 0.1 + late, t)
  const eat = (1 - run) * (1 - joy)
  const beat = time * 15 + i * 2.1
  const bite = 0.5 + 0.5 * sin(beat)
  const leap = abs(sin(time * 7.5 + i * 0.9)) * joy
  const stride = sin(time * 19 + i * 1.7) * run

  _body.compose(
    _p.set(x, leap * 0.75 + abs(stride) * 0.12, z),
    _q.setFromEuler(_e.set(0, Math.atan2(flight.x - x, flight.z - z), sin(time * 7.5 + i) * 0.07 * joy, 'YXZ')),
    _s.setScalar(mix(0.6, 1, min(1, here * 4))),
  )
  shadow(x, z, 0.95, 0.85)

  for (const s of SIDES) {
    joint(_limb, _body, s * 0.27, 1.04, 0, s * stride * 0.95 + leap * (s > 0 ? 0.45 : -0.15), 0, s * 0.07 * joy)
    part(_limb, 0, -0.47, 0, 0.51, 1, 0.51, look.legs)
    part(_limb, 0, -0.95, 0.05, 0.54, 0.2, 0.64, SHOE)
  }

  // Bent over the sushi, a little deeper at every bite.
  joint(_top, _body, 0, 1.02, 0, run * 0.28 + eat * (0.3 + bite * 0.2) - joy * 0.12, 0, eat * sin(beat * 0.5) * 0.06)
  part(_top, 0, 0.54, 0, 1.06, 1.04, 0.56, look.shirt)
  part(_top, 0, 0.05, 0, 1.09, 0.13, 0.6, BELT)
  for (const s of SIDES) {
    // One hand after the other goes for it and back to the mouth.
    const grab = 0.5 + 0.5 * sin(beat * 0.5 + (s > 0 ? 0 : PI))
    const lift = run * (-1.25 - s * stride * 0.5) + eat * (-1.15 - grab * 0.75) + joy * (-2.95 + sin(time * 15 + i) * 0.14)
    joint(_limb, _top, s * 0.77, 0.94, 0, lift, -s * eat * (0.15 + grab * 0.35), s * joy * 0.16)
    part(_limb, 0, -0.42, 0, 0.45, 1.06, 0.45, look.skin)
    part(_limb, 0, -0.1, 0, 0.51, 0.52, 0.51, look.shirt)
  }

  joint(_head, _top, 0, 1.4, 0.02, eat * (0.1 + bite * 0.16) - joy * 0.1, 0, sin(time * 7.5 + i * 2) * 0.1 * joy)
  heads.setMatrixAt(i, _head)
  heads.setColorAt(i, look.skin)
  for (const b of look.hair) part(_head, b[0], b[1], b[2], b[3], b[4], b[5], b[6])
  // Chewing, then a big smile.
  part(_head, 0, -0.17, 0.325, mix(0.16, 0.24, joy), 0.05 + eat * bite * 0.12 + joy * 0.09 + run * 0.06, 0.06, MOUTH)
}

/** Bits of rice, thrown up as it gets eaten and left lying. */
function crumbs(flight) {
  const tint = TINTS[flight.using] ?? RICE
  const t = flight.age - ARRIVED + 0.1
  const every = (EATEN - ARRIVED) / CRUMBS
  for (let i = 0; i < CRUMBS; i += 1) {
    const age = t - i * every
    if (age <= 0) break
    const k = min(1, age / 0.62)
    const size = 0.2 + chance(i) * 0.16
    const a = i * 2.4 + chance(i + 90) * 0.8
    const from = rollHalf(flight.full) * 0.5
    const out = from + (0.3 + chance(i + 40) * (1.7 + flight.full * 0.35)) * k
    const high = min(flight.full, 1.6) * (1 - k) + 4 * k * (1 - k) * (1 + chance(i + 7) * 0.9)
    const spin = (1 - k) * 9
    _m.compose(
      _p.set(flight.x + cos(a) * out, size * 0.42 + high, flight.z + sin(a) * out),
      _q.setFromEuler(_e.set(spin, a, spin * 0.7, 'YXZ')),
      _s.set(size * 1.35, size * 0.85, size),
    )
    if (n >= MAX_PARTS) return
    parts.setMatrixAt(n, _m)
    parts.setColorAt(n, i % 9 === 4 ? NORI : i % 2 ? tint : RICE)
    n += 1
  }
}

/** Where he is `t` into the feast, into `_at`: in from the right, to the side nobody stands at. */
const _at = new Vector3()
function richAt(flight, t) {
  const far = (1 - smooth(RICH_COMES, RICH_HERE, t)) * 9
  const out = Math.max(3.9, flight.full * 0.6 + 2.6)
  return _at.set(flight.x + out * 0.86 + far, 0, flight.z + out * 0.56 + far * 0.45)
}

/** He runs in losing banknotes, turns to you and throws them about with both hands. */
function richMan(flight, time, shadow) {
  const t = flight.age
  if (t < RICH_COMES) return false
  const { x, z } = richAt(flight, t)
  const here = smooth(RICH_COMES, RICH_HERE, t)
  const run = 1 - smooth(0.85, 1, here)
  const pays = 1 - run
  const stride = sin(time * 20) * run
  const fling = 0.5 + 0.5 * sin((t - RICH_HERE) * 13)
  _body.compose(
    _p.set(x, abs(stride) * 0.16 + pays * fling * 0.14, z),
    _q.setFromEuler(_e.set(0, mix(-PI * 0.65, 0.3, smooth(RICH_HERE - 0.15, RICH_HERE + 0.1, t)), 0, 'YXZ')),
    _s.setScalar(1.12 * mix(0.5, 1, min(1, here * 5))),
  )
  shadow(x, z, 1.1, 1)
  for (const s of SIDES) {
    joint(_limb, _body, s * 0.27, 1.04, 0, s * stride * 1.05, 0, s * 0.1 * pays)
    part(_limb, 0, -0.47, 0, 0.51, 1, 0.51, INK)
    part(_limb, 0, -0.95, 0.05, 0.54, 0.2, 0.64, INK)
  }
  joint(_top, _body, 0, 1.02, 0, run * 0.3 - pays * fling * 0.16, sin(time * 6) * 0.1 * pays)
  part(_top, 0, 0.54, 0, 1.08, 1.04, 0.58, INK)
  part(_top, 0, 0.82, 0.29, 0.4, 0.44, 0.06, RICE)
  part(_top, 0, 0.7, 0.33, 0.15, 0.62, 0.06, GOLD)
  for (const s of SIDES) {
    joint(_limb, _top, s * 0.79, 0.94, 0, run * (-0.9 - s * stride) + pays * (-1.5 - fling * 1.4), 0, s * pays * 0.35)
    part(_limb, 0, -0.42, 0, 0.45, 1.06, 0.45, RICH_SKIN)
    part(_limb, 0, -0.22, 0, 0.52, 0.76, 0.52, INK)
    // A fistful of it.
    part(_limb, 0, -0.99, 0.06, 0.56, 0.12, 0.34, MONEY[0])
  }
  joint(_head, _top, 0, 1.4, 0.02, -pays * 0.08, 0, sin(time * 6) * 0.08)
  heads.setMatrixAt(GUESTS.length, _head)
  heads.setColorAt(GUESTS.length, RICH_SKIN)
  for (const b of HAT) part(_head, b[0], b[1], b[2], b[3], b[4], b[5], b[6])
  part(_head, 0, -0.17, 0.325, 0.26, 0.12, 0.06, RICE)
  notes(flight)
  return true
}

/** The money: the first few lost on the way, the rest thrown up, all of it left lying. */
function notes(flight) {
  const { age } = flight
  for (let i = 0; i < NOTES; i += 1) {
    const lost = i < 10
    const from = lost ? RICH_COMES + 0.12 + i * 0.075 : RICH_HERE + 0.12 + (i - 10) * 0.05
    const t = age - from
    if (t <= 0) continue
    richAt(flight, from)
    const life = lost ? 0.8 : 1.35
    const k = min(1, t / life)
    const a = i * 2.4 + chance(i) * 0.9
    const out = (lost ? 0.9 : 1.2 + chance(i + 30) * 3.4) * (1 - (1 - k) ** 2)
    // Quickly up, then down slowly, turning over and over.
    const high = lost ? 1.6 * (1 - k) : 2.6 * (1 - k) + 9 * k * (1 - k) * (0.7 + chance(i + 60) * 0.7)
    const spin = (1 - k) * (7 + chance(i + 5) * 6)
    const coin = i % 4 === 3
    _m.compose(
      _p.set(_at.x + cos(a) * out, 0.07 + (i % 5) * 0.012 + high, _at.z + sin(a) * out),
      _q.setFromEuler(_e.set(spin, a + spin * 0.4, spin * 0.6, 'YXZ')),
      _s.set(coin ? 0.27 : 0.56, 0.05, coin ? 0.27 : 0.3),
    )
    if (n >= MAX_PARTS) return
    parts.setMatrixAt(n, _m)
    parts.setColorAt(n, MONEY[coin ? 3 : i % 3])
    n += 1
  }
}

/** Lays them out for this frame; `shadow(x, z, w, d)` puts the soft one under each. */
export function drawCustomers(flight, time, shadow) {
  if (!parts) return
  n = 0
  const feast = flight.phase === 'feast' || flight.phase === 'back'
  heads.count = feast ? GUESTS.length : 0
  if (feast) {
    for (let i = 0; i < GUESTS.length; i += 1) guest(i, flight, time, shadow)
    crumbs(flight)
    if (flight.result.rich && richMan(flight, time, shadow)) heads.count += 1
    parts.instanceMatrix.needsUpdate = parts.instanceColor.needsUpdate = true
    heads.instanceMatrix.needsUpdate = heads.instanceColor.needsUpdate = true
  }
  parts.count = n
}
