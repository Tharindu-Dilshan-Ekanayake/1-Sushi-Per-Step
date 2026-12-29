import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { ExtrudeGeometry, Matrix4, Quaternion, Shape, Vector3 } from 'three'

import { cartZ, FIELD, GYM, RICE_STANDS, STAND, THROW } from '@shared/world'

import { getGame, guideStep } from '../../store/game'
import { createToyInstances, PropBuilder } from '../blocks'
import { sharedMaterials, STYLE } from '../materials'
import { runtime } from '../runtime'
import { PALETTE } from '../sceneStyle'

const MAX_ARROWS = 6
const GAP = 2.4
/** Off the floor. */
const LIFT = 0.35

/** Where each step of the guide sends you, as { x, z }; null once you're there. */
const GOALS = {
  roll: (p) => (p.z < FIELD.maxZ - 2 ? null : { x: 0, z: FIELD.maxZ - 6 }),
  throw: () => ({ x: 0, z: THROW.line }),
  buy: () => ({ x: RICE_STANDS[1].x + STAND.size / 2 + 1, z: RICE_STANDS[1].z }),
  train: () => ({ x: GYM.x - 1, z: cartZ(0) }),
}

const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _s = new Vector3()
const UP = new Vector3(0, 1, 0)

/** An arrowhead lying flat, pointing along +Z. */
function arrowGeometry() {
  const shape = new Shape()
  const outline = [[0, 1], [0.95, -0.7], [0, -0.25], [-0.95, -0.7]]
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  const flat = new ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false }).rotateX(Math.PI / 2)
  const p = new PropBuilder()
  p.add(flat, { color: PALETTE.arrow, style: STYLE.GLOW })
  flat.dispose()
  return p.build()
}

/** Red arrows from you to where the guide wants you, marching on, gone once you're there. */
export function TutorialArrows() {
  const ref = useRef(null)
  const mesh = useMemo(() => createToyInstances(arrowGeometry(), sharedMaterials().toy, MAX_ARROWS), [])
  useEffect(
    () => () => {
      mesh.geometry.dispose()
      mesh.dispose()
    },
    [mesh],
  )

  useFrame((state) => {
    const instanced = ref.current
    if (!instanced) return
    const { position: p, cart, frozen } = runtime.player
    const goal = !frozen && cart < 0 && !runtime.flight.phase ? GOALS[guideStep(getGame())?.id]?.(p) : null
    let count = 0
    if (goal) {
      const dx = goal.x - p.x
      const dz = goal.z - p.z
      const length = Math.hypot(dx, dz)
      _q.setFromAxisAngle(UP, Math.atan2(dx, dz))
      // Every arrow a step on, the first one fading in and the last one out.
      for (let d = 2.2 + ((state.clock.elapsedTime * 3.4) % GAP); d < length - 0.8 && count < MAX_ARROWS; d += GAP) {
        const size = Math.max(0.01, Math.min(1, (d - 2) / 1.5, (length - d) / 2))
        _m.compose(_p.set(p.x + (dx / length) * d, LIFT, p.z + (dz / length) * d), _q, _s.setScalar(size))
        instanced.setMatrixAt(count, _m)
        count += 1
      }
    }
    instanced.count = count
    if (count) instanced.instanceMatrix.needsUpdate = true
  })

  return <primitive ref={ref} object={mesh} />
}

export default TutorialArrows
