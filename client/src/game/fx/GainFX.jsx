import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'

import { runtime } from '../runtime'
import { drainStepFx } from './fxQueue'
import { spawnPopup, updatePopups } from './popups'

const _at = new Vector3()
const PLAIN = { color: '#ffffff' }
/** Power has its picture beside it. */
const POWER = { color: '#7fd4ff', scale: 0.85 }
const BIG = { color: '#a6ff6a', scale: 1.7, life: 1600 }
/** Under a bubble's boost the numbers take its colour. */
const BOOSTED = {
  green: { color: '#b6ff7a', scale: 1.15 },
  blue: { color: '#7fd4ff', scale: 1.15 },
  rainbow: { color: '#ffd84a', scale: 1.4 },
}

/** Beside you as the camera sees it, a little scattered so a run of them can be read. */
function show({ text, power, bubble, big }) {
  // Nobody's looking at you while your sushi flies.
  if (runtime.flight.phase && runtime.flight.phase !== 'aim') return
  const p = runtime.player.position
  const { yaw } = runtime.camera
  const side = big ? 0 : (Math.random() < 0.5 ? -1 : 1) * (1.3 + Math.random() * 0.9)
  _at.set(p.x + Math.cos(yaw) * side, p.y + (big ? 3 : 1.1 + Math.random() * 1.1), p.z - Math.sin(yaw) * side)
  spawnPopup(text, _at, big ? BIG : (BOOSTED[bubble] ?? (power ? POWER : PLAIN)), power)
}

/** The numbers that float up as you roll and train, and level-ups. Moves every live one each frame. */
export function GainFX() {
  const size = useThree((s) => s.size)

  useFrame((state) => {
    drainStepFx(show)
    updatePopups(state.camera, size.width, size.height)
  })

  return null
}

export default GainFX
