import { WALK_SPEED } from './balance.js'
import { groundAt, LOBBY, SOLIDS } from './world.js'

/** Walking about the lobby: a circle among boxes, up and down the treadmills, and a jump. */

const RADIUS = 0.75
const GRAVITY = 34
const JUMP = 11.5
/** How quickly you get up to speed and stop, and turn (per second). */
const GRIP = 12

export const createMover = (x, y, z) => ({ x, y, z, vx: 0, vy: 0, vz: 0, yaw: Math.PI, speed: 0, air: false })

/**
 * Moves `m` for `dt` seconds towards (ix, iz), a direction no longer than 1. Returns
 * 'jump' or 'land' if that happened.
 */
export function stepMover(m, ix, iz, jump, dt, speed = WALK_SPEED) {
  const k = 1 - Math.exp(-GRIP * dt)
  m.vx += (ix * speed - m.vx) * k
  m.vz += (iz * speed - m.vz) * k
  m.x += m.vx * dt
  m.z += m.vz * dt
  let event = null
  if (jump && !m.air) {
    m.vy = JUMP
    m.air = true
    event = 'jump'
  }
  if (m.air) {
    m.vy -= GRAVITY * dt
    m.y += m.vy * dt
    const floor = groundAt(m.x, m.z)
    if (m.y <= floor) {
      m.y = floor
      m.vy = 0
      m.air = false
      event = 'land'
    }
  }
  for (let i = 0; i < SOLIDS.length; i += 1) {
    const s = SOLIDS[i]
    const nx = Math.max(s.minX, Math.min(m.x, s.maxX))
    const nz = Math.max(s.minZ, Math.min(m.z, s.maxZ))
    const dx = m.x - nx
    const dz = m.z - nz
    const d = Math.hypot(dx, dz)
    if (d >= RADIUS) continue
    if (d > 1e-4) {
      m.x = nx + (dx / d) * RADIUS
      m.z = nz + (dz / d) * RADIUS
      continue
    }
    // Right inside: out by the nearest side.
    const out = [m.x - s.minX, s.maxX - m.x, m.z - s.minZ, s.maxZ - m.z]
    const side = out.indexOf(Math.min(...out))
    if (side === 0) m.x = s.minX - RADIUS
    else if (side === 1) m.x = s.maxX + RADIUS
    else if (side === 2) m.z = s.minZ - RADIUS
    else m.z = s.maxZ + RADIUS
  }
  m.x = Math.min(LOBBY.maxX - RADIUS, Math.max(LOBBY.minX + RADIUS, m.x))
  m.z = Math.min(LOBBY.maxZ - RADIUS, Math.max(LOBBY.minZ + RADIUS, m.z))
  if (!m.air) m.y = groundAt(m.x, m.z)
  m.speed = Math.hypot(m.vx, m.vz)
  if (ix * ix + iz * iz > 0.01) {
    const want = Math.atan2(ix, iz)
    const turn = Math.atan2(Math.sin(want - m.yaw), Math.cos(want - m.yaw))
    m.yaw += turn * (1 - Math.exp(-11 * dt))
  }
  return event
}
