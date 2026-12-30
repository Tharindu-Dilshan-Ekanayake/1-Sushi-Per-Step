import { Vector3 } from 'three'

import { createMover } from '@shared/mover'
import { SPAWN } from '@shared/world'

import { createAvatar } from './avatar/avatars'

/**
 * Per-frame mutable state shared between systems.
 *
 * Deliberately outside React and zustand: it changes every frame, nothing should
 * re-render because of it, and every reader lives in a `useFrame` or a timer. UI that
 * needs a slow-changing derivative of it (which stand the player is at, say) gets it
 * from the 10 Hz game ticker, which is the only thing that copies from here into the
 * store.
 */
export const runtime = {
  player: {
    /** Where your feet are. */
    position: new Vector3(SPAWN.x, SPAWN.y, SPAWN.z),
    /** How you move (shared/mover.js); Player.jsx steps it. */
    mover: createMover(SPAWN.x, SPAWN.y, SPAWN.z),
    speed: 0,
    /** 'idle' | 'walk' | 'push' (at the gym) | 'jump' | 'throw' */
    anim: 'idle',
    /** Input is ignored while a moment plays, and behind the loading screen. */
    frozen: true,
    /** The cart you're pushing at the gym, or -1; and the one you just let go of. */
    cart: -1,
    /** Your place at it (PLACES), and when to look for a better one. */
    place: null,
    lookAt: 0,
    /** Whether you've stood still since you took hold of it. */
    settled: false,
    left: -1,
    /** You've been away from the line since the last throw: crossing it takes aim. */
    armed: true,
    /** Your emote goes on until then (performance.now()); `emoteStill` = only while you stand still. */
    emoteUntil: 0,
    emoteStill: false,
  },

  /** You, as you're drawn. */
  avatar: createAvatar({ local: true }),

  /**
   * Your throw (throwing.js). `phase`: '' none, 'aim' with the meter going, 'wait' for the
   * server, 'fly', 'feast' at the end of it, 'back' on the way home. The rest is the sushi in
   * the air, drawn by Rolls.jsx.
   */
  flight: { phase: '', age: 0, meter: 0, x: 0, y: 0, z: 0, r: 0, spin: 0, using: 'white', full: 0, metres: 0, seconds: 1, x0: 0, z0: 0, z1: 0, hurry: 1, hops: 0, high: 0, perfect: false, show: '', cue: 0, result: null },

  /** Touch input, written by the on-screen joystick. -1..1, +y = forward. */
  input: {
    joyX: 0,
    joyY: 0,
    jump: false,
  },

  camera: {
    yaw: 0,
    pitch: 0.34,
    distance: 9.5,
    /** Set to jump the camera straight to its target next frame. */
    snap: false,
    /** When the player last turned the camera by hand (performance.now()). */
    touchedAt: 0,
  },
}

/** Puts you at (x, y, z), facing `yaw` (north without one). `soft`: the camera glides there. */
export function placePlayer(x, y, z, { yaw = Math.PI, soft = false } = {}) {
  const { player, avatar, camera } = runtime
  const m = player.mover
  Object.assign(m, { x, y, z, vx: 0, vy: 0, vz: 0, yaw, speed: 0, air: false })
  player.position.set(x, y, z)
  player.speed = 0
  player.cart = -1
  avatar.x = x
  avatar.y = y
  avatar.z = z
  avatar.yaw = yaw
  if (!soft) camera.snap = true
}

/** Back to where you first stood. */
export function goHome() {
  runtime.camera.yaw = 0
  runtime.camera.pitch = 0.34
  runtime.flight.phase = ''
  runtime.flight.r = 0
  placePlayer(SPAWN.x, SPAWN.y, SPAWN.z)
}
