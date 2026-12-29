import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Color, Euler, Matrix4, Quaternion, Vector3 } from 'three'

import { CARTS } from '@shared/balance'
import { cartZ, groundAt, laneAt, PLACE_GAP, RAMP } from '@shared/world'

import { useGame } from '../../store/game'
import { useQuality } from '../../store/quality'
import { avatars } from '../avatar/avatars'
import { SHOVE } from '../avatar/poses'
import { asToyInstance, createToyInstances, PropBuilder } from '../blocks'
import { sharedMaterials, STYLE } from '../materials'
import { PALETTE } from '../sceneStyle'
import { BALL, DISC } from './shapes'

/** Where along its ramp a cart stands. */
const CART_X = 37.5
const WOOD = '#efcf83'
const BEAM = '#d9b061'
const WHEEL = '#6b2f22'
/** How big a wheel is. */
const RADIUS = 0.95
const BLACK = new Color('#000000')
/** How many sushi are on each, by layers. */
const LOADS = [[1], [3], [6], [9], [9, 3], [9, 6, 1]]
/** Where the sushi of a layer stand: { along, across } the cart. */
const SPOTS = {
  1: [[0, 0]],
  3: [[0, -1.95], [0, 0], [0, 1.95]],
  6: [-1, 1].flatMap((x) => [-1.95, 0, 1.95].map((z) => [x, z])),
  9: [-1.95, 0, 1.95].flatMap((x) => [-1.95, 0, 1.95].map((z) => [x, z])),
}
const TALL = 1.5
/** The first cart has one, but a big one. */
const BIG = 1.45
/** From the middle of a cart to its sides, and to its wheels. */
const SIDE = 3.25
const AXLE = 3.65
/** The handle, along and up from the middle of the cart: where the hands of the first row are. */
const BAR = [-5.72, 1.1]

/**
 * Cart `i` on its treadmill: a wooden barrow with sushi standing on it, its handle towards you.
 * One you can't push yet is nothing but a black shape.
 */
function cart(props, i, open) {
  const paint = (color) => (open ? color : '#000000')
  props.transform = new Matrix4().makeRotationZ(Math.atan(RAMP.slope)).setPosition(CART_X, groundAt(CART_X, cartZ(i)), cartZ(i))
  props.box(0, 1.4, 0, 6.6, 0.3, SIDE * 2, paint(WOOD))
  for (const s of [-1, 1]) {
    props.box(0, 1.78, s * SIDE, 7, 0.75, 0.24, paint(BEAM))
    // Two arms down to the handle, with a golden knob at each end of it.
    props.box(-4.55, 1.32, s * SIDE, 2.7, 0.34, 0.3, paint('#7d3a28'), STYLE.SMOOTH, [0, 0, 0.17])
    props.add(BALL, { position: [...BAR, s * (SIDE + 0.42)], scale: 0.3, color: paint(PALETTE.gold) })
  }
  for (const s of [-1, 1]) props.box(s * 3.3, 1.7, 0, 0.24, 0.5, SIDE * 2 - 0.3, paint(BEAM))
  // One handle for everybody, all the way across, with a grip at each place.
  const across = [Math.PI / 2, 0, 0]
  props.add(DISC, { position: [...BAR, 0], rotation: across, scale: [0.17, SIDE * 2 + 0.7, 0.17], color: paint('#a3402f') })
  for (const z of [-PLACE_GAP, 0, PLACE_GAP]) props.add(DISC, { position: [...BAR, z], rotation: across, scale: [0.23, 1.7, 0.23], color: paint('#fff3d6') })
  const k = i ? 1 : BIG
  const tall = TALL * k
  LOADS[i].forEach((count, layer) => {
    const y = 1.55 + layer * TALL
    for (const [x, z] of SPOTS[count]) {
      props.add(DISC, { position: [x, y + tall / 2, z], scale: [0.84 * k, tall, 0.84 * k], color: paint(PALETTE.nori) })
      if (!open || layer < LOADS[i].length - 1) continue
      props.add(DISC, { position: [x, y + tall / 2 + 0.03, z], scale: [0.7 * k, tall, 0.7 * k], color: '#fffaf0' })
      props.box(x - 0.14 * k, y + tall + 0.05, z, 0.3 * k, 0.1, 0.6 * k, '#ff8a2e')
      props.box(x + 0.18 * k, y + tall + 0.05, z, 0.24 * k, 0.1, 0.5 * k, '#8fd23f')
    }
  })
}

/** A wheel, across the cart: with spokes, so that you see it turn. */
function wheel() {
  const props = new PropBuilder()
  props.add(DISC, { rotation: [Math.PI / 2, 0, 0], scale: [RADIUS, 0.5, RADIUS], color: WHEEL })
  for (const turn of [0, Math.PI / 2]) props.box(0, 0, 0, RADIUS * 1.6, 0.2, 0.56, '#8a4330', STYLE.SMOOTH, [0, 0, turn])
  props.add(DISC, { rotation: [Math.PI / 2, 0, 0], scale: [0.34, 0.62, 0.34], color: '#a9553c' })
  return props.build()
}

/** How far each cart has been shoved (0-1), and those of this frame. */
const shoved = new Float32Array(CARTS.length)
const now = new Float32Array(CARTS.length)

const TILT = Math.atan(RAMP.slope)
const UP = [Math.cos(TILT), Math.sin(TILT)]
const _m = new Matrix4()
const _q = new Quaternion()
const _e = new Euler()
const _p = new Vector3()
const _one = new Vector3(1, 1, 1)

/** Cart `i`'s four wheels, where they are with it `far` (m) up from where it stands. */
function putWheels(wheels, i, far) {
  const [c, s] = UP
  for (let k = 0; k < 4; k += 1) {
    const along = (k < 2 ? -2.1 : 2.1) + far
    _p.set(CART_X + along * c - RADIUS * s, groundAt(CART_X, cartZ(i)) + along * s + RADIUS * c, cartZ(i) + (k % 2 ? AXLE : -AXLE))
    wheels.setMatrixAt(i * 4 + k, _m.compose(_p, _q.setFromEuler(_e.set(0, 0, TILT - far / RADIUS)), _one))
  }
  wheels.instanceMatrix.needsUpdate = true
}

/**
 * What stands on the treadmills. Every cart you may push is a mesh of its own, as each push
 * shoves it up a little and it rolls back; the black ones are one, and all the wheels are one.
 * Built again when a rebirth opens another.
 */
export function Gym() {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const open = useGame((s) => CARTS.filter((c) => c.rebirths <= s.profile.rebirths).length)
  const made = useMemo(() => {
    const { toy } = sharedMaterials()
    const mesh = (from, to) => {
      const props = new PropBuilder()
      for (let i = from; i < to; i += 1) cart(props, i, i < open)
      return asToyInstance(props.build(), toy)
    }
    const carts = Array.from({ length: open }, (_, i) => mesh(i, i + 1))
    const wheels = createToyInstances(wheel(), toy, CARTS.length * 4)
    wheels.count = CARTS.length * 4
    CARTS.forEach((_, i) => {
      putWheels(wheels, i, 0)
      if (i >= open) for (let k = 0; k < 4; k += 1) wheels.setColorAt(i * 4 + k, BLACK)
    })
    wheels.computeBoundingSphere()
    wheels.frustumCulled = true
    return { carts, wheels, all: [...carts, wheels, ...(open < CARTS.length ? [mesh(open, CARTS.length)] : [])] }
  }, [open])
  useEffect(
    () => () => {
      for (const mesh of made.all) {
        mesh.geometry.dispose()
        mesh.dispose()
      }
    },
    [made],
  )

  useFrame((_, dt) => {
    now.fill(0)
    for (const avatar of avatars) {
      if (avatar.anim !== 'push') continue
      const i = laneAt(avatar.z)
      if (i >= 0 && i < now.length) now[i] = Math.max(now[i], avatar.shove)
    }
    for (let i = 0; i < made.carts.length; i += 1) {
      const to = Math.max(now[i], shoved[i] - dt * 4, 0)
      if (to === shoved[i]) continue
      shoved[i] = to
      const far = to * SHOVE
      made.carts[i].position.set(UP[0] * far, UP[1] * far, 0)
      putWheels(made.wheels, i, far)
    }
  })

  return made.all.map((mesh) => <primitive key={mesh.uuid} object={mesh} castShadow={shadows} />)
}

export default Gym
