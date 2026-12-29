import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'

import { stepMover } from '@shared/mover'
import { isCartOpen } from '@shared/logic'
import { cartAt, cartZ, FIELD, groundAt, GYM, inField, PLACES, THROW } from '@shared/world'

import { sfx } from '../audio/sfx'
import { useBloxity } from '../bloxity/BloxityContext'
import { actions } from '../net/actions'
import { shareLook } from '../net/connection'
import { getGame, useGame } from '../store/game'
import { animate, avatars } from './avatar/avatars'
import { hatMaterial } from './avatar/hats'
import { useAvatar, useHat } from './avatar/useAvatar'
import { playShow, showing } from './cutscenes'
import { keepEmote, playEmote } from './emotes'
import { footsteps } from './footsteps'
import { runtime } from './runtime'
import { dropAim, stepFlight, takeAim, timingNow } from './throwing'
import useKeyboard from './useKeyboard'

/** Letting go of a cart: this fast back and up. */
const HOP_BACK = 13
const HOP_UP = 7
/** Left alone this long (ms), you start dancing by yourself, for DANCE_MS. */
const BORED_MS = 14000
const DANCE_MS = 3200

/** The nearest free place at cart `index`, as far to the front as there is one. */
function placeAt(index) {
  const { avatar, player } = runtime
  const { z } = player.mover
  let best = PLACES[0]
  let least = Infinity
  for (const place of PLACES) {
    const atX = GYM.x + place.x
    const atZ = cartZ(index) + place.z
    let cost = place.row * 100 + Math.abs(atZ - z)
    for (const other of avatars) if (other !== avatar && other.anim === 'push' && Math.abs(other.z - atZ) < 0.9 && Math.abs(other.x - atX) < 0.75) cost += 1000
    if (cost >= least) continue
    least = cost
    best = place
  }
  return best
}

/** Both hands on cart `index`, facing it: that's where you stay until you jump or back off. */
function grabCart(index) {
  const { player } = runtime
  player.place = placeAt(index)
  player.lookAt = performance.now() + 700
  player.cart = index
  player.settled = false
  actions.train(index)
  sfx.cartGrab()
}

function letGo() {
  const { player } = runtime
  const m = player.mover
  player.left = player.cart
  player.cart = -1
  m.vx = -HOP_BACK
  m.vy = HOP_UP
  m.air = true
  actions.leave()
  sfx.cartStop()
  sfx.jump()
}

/** Where Auto Roll is heading at `time`: round and round the field, never the same way twice. */
const wayX = (time) => ((FIELD.minX + FIELD.maxX) / 2) + (FIELD.maxX - 4) * Math.sin(time * 0.71)
const wayZ = (time) => ((FIELD.minZ + FIELD.maxZ) / 2) + ((FIELD.maxZ - FIELD.minZ) / 2 - 4) * Math.sin(time * 0.43 + 1)

/**
 * You: moved by your keys or the joystick, relative to the camera, pushing your sushi.
 *
 * No physics engine: shared/mover.js walks a circle among boxes, so there are no rigid bodies
 * at all. Reads and writes `runtime`; never touches React state per frame.
 *
 * @param {{ onAvatarReady?: () => void }} props
 */
export function Player({ onAvatarReady }) {
  const keys = useKeyboard()
  const held = useRef(false)
  /** When you last did anything. */
  const busyAt = useRef(0)

  const { avatar: equipped, proportions } = useBloxity()
  const { avatar } = runtime
  useAvatar(avatar, { equipped, proportions, local: true, onReady: onAvatarReady })
  const hat = useGame((s) => s.profile.hat)
  useHat(avatar, hat)
  useEffect(() => shareLook(equipped, proportions), [equipped, proportions])

  const rice = useGame((s) => s.profile.rice)
  const using = useGame((s) => s.profile.using)
  const team = useGame((s) => s.profile.team)
  useEffect(() => {
    avatar.roll.rice = rice
    avatar.roll.using = using
    avatar.team = team
  }, [avatar, rice, using, team])

  useEffect(() => {
    avatars.add(avatar)
    return () => avatars.delete(avatar)
  }, [avatar])

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)
    const { avatar: me, player, input, camera, flight } = runtime
    const m = player.mover
    const k = keys.current
    const now = performance.now()

    const pressed = k.jump || input.jump
    const jump = pressed && !held.current && !player.frozen && !flight.phase
    held.current = pressed

    let side = 0
    let ahead = 0
    const busy = stepFlight(dt)
    if (!player.frozen && !busy) {
      side = (k.right ? 1 : 0) - (k.left ? 1 : 0) + input.joyX
      ahead = (k.forward ? 1 : 0) - (k.backward ? 1 : 0) + input.joyY
      const l = Math.hypot(side, ahead)
      if (l > 1) {
        side /= l
        ahead /= l
      }
    }
    const sin = Math.sin(camera.yaw)
    const cos = Math.cos(camera.yaw)
    let ix = -sin * ahead + cos * side
    let iz = -cos * ahead - sin * side
    const steering = ix * ix + iz * iz > 0.02

    let anim = 'idle'
    // Over your head it goes, highest where the meter is green.
    me.raised = flight.phase === 'aim' ? 0.1 + 0.9 * timingNow() : flight.phase === 'wait' ? 1 : 0
    if (player.cart >= 0) {
      // Any way but on lets go of it; first let go of the keys that brought you.
      if (!steering) player.settled = true
      if (jump || ix < -0.5 || (player.settled && steering && ix < 0.75)) letGo()
      else {
        // Up to the handle, and on the spot from there; further up when somebody in front leaves.
        if (now > player.lookAt) {
          player.lookAt = now + 500 + Math.random() * 600
          player.place = placeAt(player.cart)
        }
        const pull = 1 - Math.exp(-10 * dt)
        m.x += (GYM.x + player.place.x - m.x) * pull
        m.z += (cartZ(player.cart) + player.place.z - m.z) * pull
        m.yaw += Math.atan2(Math.sin(Math.PI / 2 - m.yaw), Math.cos(Math.PI / 2 - m.yaw)) * pull
        m.y = groundAt(m.x, m.z)
        m.vx = m.vz = m.speed = 0
        anim = 'push'
      }
    } else if (flight.phase) {
      // On the line: only back off it.
      if (flight.phase === 'aim') {
        if (iz > 0.4) dropAim()
        m.yaw += Math.atan2(Math.sin(Math.PI - m.yaw), Math.cos(Math.PI - m.yaw)) * (1 - Math.exp(-10 * dt))
      } else if (flight.phase === 'show' ? flight.age < 0.5 : flight.phase === 'fly' && flight.age < 0.5) anim = 'throw'
      m.vx = m.vz = m.speed = 0
    } else {
      const game = getGame()
      const { passes } = game.profile
      if (!steering && passes.autoRoll && game.autoRoll && !player.frozen && inField(m.x, m.z)) {
        const time = state.clock.elapsedTime * 0.9
        const dx = wayX(time) - m.x
        const dz = wayZ(time) - m.z
        const far = Math.max(1, Math.hypot(dx, dz))
        ix = dx / far
        iz = dz / far
      }
      const event = stepMover(m, ix, iz, jump, dt)
      if (event === 'jump') sfx.jump()
      else if (event === 'land') sfx.jumpLand()
      footsteps(m, dt)
      anim = m.air ? 'jump' : m.speed > 0.6 ? 'walk' : 'idle'

      // Walked up to an open cart: hands on it. (One you just let go of has to be left first.)
      const cart = m.air || player.frozen ? -1 : cartAt(m.x, m.z)
      if (cart !== player.left && !m.air) player.left = -1
      if (cart >= 0 && m.x > GYM.minX + 1.4 && player.left !== cart && isCartOpen(game.profile, cart)) grabCart(cart)

      // Over the line with something to throw.
      if (m.z > THROW.line + 1.6) player.armed = true
      else if (player.armed && !m.air && !player.frozen && m.z < THROW.line && Math.abs(m.x) < THROW.maxX && me.roll.rice > 0) takeAim()
    }

    player.position.set(m.x, m.y, m.z)
    player.speed = m.speed
    player.anim = anim
    me.x = m.x
    me.y = m.y
    me.z = m.z
    me.yaw = m.yaw
    me.speed = m.speed
    me.anim = anim
    me.roll.hidden = player.cart >= 0
    // Everybody else sees you on the line meanwhile.
    if (showing()) playShow(me)
    animate(me, dt)

    if (anim !== 'idle' || flight.phase || player.frozen || !busyAt.current) busyAt.current = now
    else if (now - busyAt.current > BORED_MS) {
      busyAt.current = now
      if (!me.emote) playEmote('dance', { ms: DANCE_MS, still: true, quiet: true })
    }
    keepEmote(now, m.speed > 0.6 || m.air, player.cart >= 0 || flight.phase !== '')
  })

  return (
    <>
      <primitive object={avatar.root} />
      {/* So that the hats' shader is made with all the others, before anybody wears one. */}
      <mesh visible={false} material={hatMaterial()}>
        <bufferGeometry />
      </mesh>
    </>
  )
}

export default Player
