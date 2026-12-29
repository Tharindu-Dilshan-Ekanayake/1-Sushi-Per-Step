import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BufferAttribute, CylinderGeometry, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three'

import { RICES } from '@shared/balance'
import { RICE_STANDS } from '@shared/world'

import { MAX_PLAYERS } from '../../store/game'
import { getQuality, useQuality } from '../../store/quality'
import { avatars, FIRST, rollHalf } from '../avatar/avatars'
import { runtime } from '../runtime'
import { createRiceMaterial, disposeRice, PART, RICE_COLORS } from './rice'

/** Everyone's, everyone's on its way down the track, and yours. */
const MAX_ROLLS = MAX_PLAYERS * 2 + 1

const _m = new Matrix4()
const _q = new Quaternion()
const _turn = new Quaternion()
const _e = new Euler()
const _p = new Vector3()
const _s = new Vector3()
const AXLE = new Vector3(1, 0, 0)

/** A sushi 1 m wide and 1 m in radius, its axle along X. */
function rollGeometry(segments) {
  const g = new CylinderGeometry(1, 1, 1, segments, 1)
  const normal = g.getAttribute('normal')
  const part = new Float32Array(normal.count)
  for (let i = 0; i < part.length; i += 1) part[i] = Math.abs(normal.getY(i)) > 0.5 ? PART.END : PART.NORI
  g.setAttribute('aPart', new BufferAttribute(part, 1))
  return g.rotateZ(Math.PI / 2)
}

/** The top half of a ball, for the heaps in the shop. */
function heapGeometry() {
  const g = new SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2)
  const position = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i += 1) {
    // By the way down from the top, so the grains aren't stretched on the sides.
    const turn = Math.atan2(position.getZ(i), position.getX(i))
    const down = Math.acos(Math.min(1, position.getY(i))) * 1.25
    uv.setXY(i, Math.cos(turn) * down, Math.sin(turn) * down)
  }
  g.setAttribute('aPart', new BufferAttribute(new Float32Array(position.count).fill(PART.RICE), 1))
  return g
}

/** `max` copies of `geometry`, each with colours of its own. */
function riceInstances(geometry, material, max) {
  for (const name of ['aColor', 'aDark', 'aFleck']) geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(max * 3), 3))
  const mesh = new InstancedMesh(geometry, material, max)
  mesh.count = 0
  return mesh
}
/** Gives copy `i` the colours of rice `id`; says if that was any change. */
function paint(mesh, i, id, painted) {
  if (painted[i] === id) return false
  painted[i] = id
  const { attributes } = mesh.geometry
  const c = RICE_COLORS[id] ?? RICE_COLORS.white
  c.color.toArray(attributes.aColor.array, i * 3)
  c.dark.toArray(attributes.aDark.array, i * 3)
  c.fleck.toArray(attributes.aFleck.array, i * 3)
  return true
}
function repaint(mesh) {
  const { attributes } = mesh.geometry
  attributes.aColor.needsUpdate = true
  attributes.aDark.needsUpdate = true
  attributes.aFleck.needsUpdate = true
}

let news = false
/** Sushi number `n` in its place, facing `yaw`. Returns how many there are now. */
function put(rolls, n, roll, yaw, painted) {
  if (roll.r <= 0 || n >= MAX_ROLLS) return n
  _q.setFromEuler(_e.set(0, yaw, 0)).multiply(_turn.setFromAxisAngle(AXLE, roll.spin % (Math.PI * 2)))
  rolls.setMatrixAt(n, _m.compose(_p.set(roll.x, roll.y, roll.z), _q, _s.set(rollHalf(roll.r) * 2, roll.r, roll.r)))
  if (paint(rolls, n, roll.using, painted)) news = true
  return n + 1
}
function layRolls(rolls, painted) {
  let n = 0
  for (const avatar of avatars) {
    if (avatar.visible) n = put(rolls, n, avatar.roll, avatar.yaw, painted)
    if (avatar.thrownRoll) n = put(rolls, n, avatar.thrownRoll, Math.PI, painted)
  }
  if (runtime.flight.r > 0) n = put(rolls, n, runtime.flight, Math.PI, painted)
  rolls.count = n
  if (n) rolls.instanceMatrix.needsUpdate = true
  if (news) repaint(rolls)
  news = false
}

/**
 * Every sushi there is, in one draw call: the ones being pushed, and the ones thrown. And the
 * heaps of rice in the shop, in another with the same shader.
 */
export function Rolls() {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const { rolls, heaps, material, painted } = useMemo(() => {
    const m = createRiceMaterial()
    const all = riceInstances(rollGeometry(getQuality().rollSegments), m, MAX_ROLLS)
    all.frustumCulled = false
    all.renderOrder = FIRST
    const shop = riceInstances(heapGeometry(), m, RICES.length)
    const shown = []
    RICE_STANDS.forEach((s, i) => {
      shop.setMatrixAt(i, _m.compose(_p.set(s.x, s.h + 1.05, s.z), _q.identity(), _s.set(1.45, 0.95, 1.45)))
      paint(shop, i, RICES[i].id, shown)
    })
    shop.count = RICES.length
    shop.computeBoundingSphere()
    return { rolls: all, heaps: shop, material: m, painted: [] }
  }, [])
  useEffect(
    () => () => {
      for (const mesh of [rolls, heaps]) {
        mesh.geometry.dispose()
        mesh.dispose()
      }
      material.dispose()
      disposeRice()
    },
    [rolls, heaps, material],
  )

  useFrame(() => layRolls(rolls, painted))

  return (
    <>
      <primitive object={rolls} castShadow={shadows} />
      <primitive object={heaps} />
    </>
  )
}

export default Rolls
