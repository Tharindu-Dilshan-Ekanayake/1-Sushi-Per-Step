import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { AdditiveBlending, CircleGeometry, Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three'

import { petById } from '@shared/balance'
import { groundAt, GYM, RAMP } from '@shared/world'

import { getQuality, useQuality } from '../../store/quality'
import { avatars, FIRST, rollHalf } from '../avatar/avatars'
import { createBoxInstances, disposeBlocks, toColor } from '../blocks'
import { sharedMaterials, STYLE } from '../materials'
import { showRocks } from '../cutscenes'
import { runtime } from '../runtime'
import { createCustomers, disposeCustomers, drawCustomers, showCustomers } from './customers'

/**
 * Everything small that moves: the pets walking behind everybody, made of boxes in one draw
 * call, and in a second one the soft shadows under all there is, where the sun casts none. The
 * customers at the end of a throw (customers.js) and the rings that go out from every push of a
 * cart cost theirs only while they're there.
 */

const MAX_BOXES = 360
const MAX_SHADOWS = 64
const BLACK = new Color('#23232b')
const STONE = new Color('#8d7f76')
const SPARK = new Color(3, 2.6, 0.5)
/** One ring for everybody at the handle of a cart. */
const MAX_RINGS = 10

const _root = new Matrix4()
const _m = new Matrix4()
const _q = new Quaternion()
const _e = new Euler()
const _p = new Vector3()
const _s = new Vector3()
const _pale = new Color()

/** Ears by kind, for the right-hand side: [x, y, z, w, h, d, tilt]. */
const EARS = {
  cat: [0.27, 1.02, 0, 0.24, 0.26, 0.14, -0.3],
  round: [0.36, 0.98, 0, 0.3, 0.3, 0.12, 0],
  dog: [0.5, 0.72, 0, 0.14, 0.42, 0.3, 0.2],
  bunny: [0.2, 1.22, -0.05, 0.17, 0.66, 0.12, -0.12],
  horn: [0.24, 1.08, 0.05, 0.13, 0.4, 0.13, -0.45],
}
/** How the three pets walk: this far behind you and to the side. */
const PLACES = [[-2.4, 1.5], [-2.4, -1.5], [-3.7, 0]]
/** Further off than this (m) a pet is put in its place rather than running there. */
const LOST = 14

const SLOPE = Math.atan(RAMP.slope)

/** The two meshes on screen, and how far this frame has filled them. */
let boxes = null
let shadows = null
let rings = null
let soft = true
let n = 0
let discs = 0
let waves = 0

/** A box on whatever `_root` is, tilted about its own middle. */
function box(x, y, z, w, h, d, color, tilt = 0, nod = 0) {
  if (n >= MAX_BOXES) return
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(nod, 0, tilt)), _s.set(w, h, d)).premultiply(_root)
  boxes.setMatrixAt(n, _m)
  boxes.setColorAt(n, color)
  n += 1
}

function root(x, y, z, yaw, size) {
  _root.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.setScalar(size))
}

function disc(x, z, w, d, yaw = 0) {
  if (!soft || discs >= MAX_SHADOWS) return
  const floor = groundAt(x, z)
  shadows.setMatrixAt(discs, _m.compose(_p.set(x, floor + 0.09, z), _q.setFromEuler(_e.set(0, yaw, floor > 0 ? SLOPE : 0, 'ZYX')), _s.set(w, 1, d)))
  discs += 1
}

/** The pale ring a push sends out over the belt, `age` (0-1) old: wider and fainter. */
function ring(x, z, age) {
  if (waves >= MAX_RINGS) return
  const wide = 0.6 + 1.5 * (1 - (1 - age) ** 2)
  const at = x + 1.35
  rings.setMatrixAt(waves, _m.compose(_p.set(at, groundAt(at, z) + 0.13, z), _q.setFromEuler(_e.set(0, 0, SLOPE)), _s.set(wide, 1, wide)))
  rings.setColorAt(waves, _pale.setScalar(0.34 * (1 - age)))
  waves += 1
}

/** Lays out every pet, customer, ring and shadow for this frame. */
function draw(camera, time, dt) {
  if (!boxes) return
  const petsTo = getQuality().petsDistance
  n = 0
  discs = 0
  waves = 0
  for (const avatar of avatars) {
    const { roll, team, pets } = avatar
    if (!avatar.visible) continue
    disc(avatar.x, avatar.z, 0.95, 0.8)
    if (roll.r > 0) disc(roll.x, roll.z, rollHalf(roll.r) * 1.25, roll.r * 0.75, avatar.yaw)
    const near = Math.hypot(camera.position.x - avatar.x, camera.position.z - avatar.z) < petsTo
    if (near && avatar.anim === 'push' && avatar.x > GYM.x - 0.7) ring(avatar.x, avatar.z, avatar.pushed)
    const sin = Math.sin(avatar.yaw)
    const cos = Math.cos(avatar.yaw)
    for (let i = 0; i < team.length && i < pets.length; i += 1) {
      const pet = pets[i]
      const [back, side] = PLACES[i]
      const dx = avatar.x + sin * back + cos * side - pet.x
      const dz = avatar.z + cos * back - sin * side - pet.z
      const far = Math.hypot(dx, dz)
      if (!pet.placed || far > LOST) {
        pet.x += dx
        pet.z += dz
        pet.yaw = avatar.yaw
        pet.placed = true
      } else if (far > 0.35) {
        const k = 1 - Math.exp(-4.5 * dt)
        pet.x += dx * k
        pet.z += dz * k
        pet.hop += Math.min(16, 6 + far * 4) * dt
        const turn = Math.atan2(dx, dz) - pet.yaw
        pet.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-9 * dt))
      } else if (Math.sin(pet.hop) > 0.05) pet.hop += 8 * dt
      if (!near) continue
      const look = petById(team[i])
      if (!look) continue
      const body = toColor(look.body)
      const top = toColor(look.top)
      root(pet.x, groundAt(pet.x, pet.z) + Math.abs(Math.sin(pet.hop)) * 0.45, pet.z, pet.yaw, 1.15)
      disc(pet.x, pet.z, 0.65, 0.6)
      box(0, 0.5, 0, 0.92, 0.74, 0.92, body)
      // What lies on it, like the fish on its rice.
      box(0, 0.92, -0.04, 1, 0.14, 0.86, top)
      const [ex, ey, ez, ew, eh, ed, tilt] = EARS[look.ears]
      const ear = look.ears === 'horn' ? top : body
      box(ex, ey, ez, ew, eh, ed, ear, tilt)
      box(-ex, ey, ez, ew, eh, ed, ear, -tilt)
      box(0.2, 0.56, 0.47, 0.13, 0.2, 0.04, BLACK)
      box(-0.2, 0.56, 0.47, 0.13, 0.2, 0.04, BLACK)
      box(0, 0.42, 0.48, 0.16, 0.09, 0.08, top)
      box(0, 0.1, 0, 0.8, 0.2, 0.74, top)
    }
  }

  const { flight } = runtime
  if (flight.r > 0 && flight.phase) disc(flight.x, flight.z, rollHalf(flight.r) * 1.25, flight.r * 0.75)
  drawCustomers(flight, time, disc)
  showRocks(root, box, STONE, SPARK)

  boxes.count = n
  if (n) {
    boxes.instanceMatrix.needsUpdate = true
    boxes.instanceColor.needsUpdate = true
  }
  shadows.count = discs
  if (discs) shadows.instanceMatrix.needsUpdate = true
  rings.count = waves
  if (waves) rings.instanceMatrix.needsUpdate = rings.instanceColor.needsUpdate = true
}

export function Actors() {
  const camera = useThree((s) => s.camera)
  const realtime = useQuality((s) => s.settings.shadows === 'realtime')

  const made = useMemo(() => {
    const all = createBoxInstances(MAX_BOXES, sharedMaterials().toy, STYLE.SMOOTH)
    all.instanceMatrix.setUsage(DynamicDrawUsage)
    all.instanceColor.setUsage(DynamicDrawUsage)
    all.renderOrder = FIRST
    const black = new MeshBasicMaterial({ color: 0x0a1a10, transparent: true, opacity: 0.26, depthWrite: false })
    const under = new InstancedMesh(new CircleGeometry(1, 14).rotateX(-Math.PI / 2), black, MAX_SHADOWS)
    under.count = 0
    under.frustumCulled = false
    under.renderOrder = 2
    // Light laid over the belt; its colour is how strong it still is.
    const light = new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false })
    const waving = new InstancedMesh(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), light, MAX_RINGS)
    for (let i = 0; i < MAX_RINGS; i += 1) waving.setColorAt(i, BLACK)
    waving.count = 0
    waving.frustumCulled = false
    waving.renderOrder = 3
    return { boxes: all, shadows: under, rings: waving, customers: createCustomers() }
  }, [])
  useEffect(() => {
    boxes = made.boxes
    shadows = made.shadows
    rings = made.rings
    showCustomers(made.customers)
    soft = !realtime
    return () => {
      boxes = null
      disposeBlocks(made.boxes)
      disposeCustomers(made.customers)
      for (const mesh of [made.shadows, made.rings]) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        mesh.dispose()
      }
    }
  }, [made, realtime])

  useFrame((state, dt) => draw(camera, state.clock.elapsedTime, Math.min(dt, 0.05)))

  return (
    <>
      <primitive object={made.boxes} castShadow={realtime} />
      <primitive object={made.shadows} />
      <primitive object={made.rings} />
      {made.customers.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} castShadow={realtime} />
      ))}
    </>
  )
}

export default Actors
