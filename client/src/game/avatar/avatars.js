import { Group, Vector2 } from 'three'

import { rollRadius, TRAIN_INTERVAL } from '@shared/balance'
import { groundAt, laneAt } from '@shared/world'

import { pose, strikePose } from './poses'

/**
 * Everybody on screen: how they stand and move their arms and legs, the sushi they push and
 * the pets behind them. Plain objects changed every frame; Player.jsx and RemotePlayers.jsx
 * move them, and one call here (`animate`) turns that into a pose.
 *
 * An avatar is one mesh with one texture (bake.js). Its arms and legs turn in the vertex
 * shader by the four angles in `limbs`, so ten players are ten draw calls, not sixty.
 */

/** Drawn before the world: what they cover never has to be shaded. */
export const FIRST = -1

/** Head to foot, in metres. */
export const TALL = 2.6

/** From the middle of a player to the near side of the sushi they push. */
const ARM = 0.72
/** How far in front of you the middle of a sushi `r` big is. */
export const rollAhead = (r) => r + ARM
/** Half as wide as a sushi `r` big is. */
export const rollHalf = (r) => 0.4 + r * 0.28

const PETS = 3

export function createAvatar({ local = false } = {}) {
  const root = new Group()
  const body = new Group()
  const hat = new Group()
  body.add(hat)
  root.add(body)
  return {
    local,
    root,
    body,
    hat,
    hatTall: 0,
    /** Left arm, right arm, left leg, right leg: turned forward (x) and out to the side (y). */
    limbs: [new Vector2(), new Vector2(), new Vector2(), new Vector2()],
    x: 0,
    y: 0,
    z: 0,
    yaw: Math.PI,
    /** Metres a second. */
    speed: 0,
    /** 'idle' | 'walk' | 'push' | 'jump' | 'throw' | 'act' (`act` in poses.js, `actAge` seconds in) */
    anim: 'idle',
    act: 'ready',
    actAge: 0,
    /** How far up over their head they hold the sushi (0-1), and how far they mean to. */
    raise: 0,
    raised: 0,
    stride: 0,
    phase: 0,
    /** At a cart: how far through this push (0-1), and how far it has shoved the cart (0-1). */
    pushed: 0,
    shove: 0,
    emote: '',
    emoteAge: 0,
    posed: 0,
    /** Seconds since the throw. */
    thrown: 9,
    visible: true,
    /** Their own look is on, or can't be had (useAvatar.js). */
    dressed: false,
    /** The sushi: as big as `rice` says, eased; turned by `spin`. */
    roll: { rice: 0, using: 'white', r: 0, spin: 0, x: 0, y: 0, z: 0, hidden: false },
    /** Where their sushi last rolled the rice up (RiceField.jsx). */
    track: { x: 0, z: 0, on: false },
    /** Ids of the pets along, and where each is. */
    team: [],
    pets: Array.from({ length: PETS }, () => ({ x: 0, z: 0, yaw: 0, hop: 0, placed: false })),
  }
}

/** Everyone there is to draw. */
export const avatars = new Set()

export function setEmote(avatar, id) {
  avatar.emote = id
  if (!id) return
  avatar.lastEmote = id
  avatar.emoteAge = 0
}

export function setDressed(avatar, dressed) {
  avatar.dressed = dressed
}

export function putOn(avatar, mesh) {
  avatar.hat.add(mesh)
  avatar.hatTall = mesh.geometry.boundingBox.max.y
}
export function takeOff(avatar, mesh) {
  avatar.hat.remove(mesh)
  avatar.hatTall = 0
}

/** A push: all at once, then slowly back. */
const shoveAt = (k) => (k < 0.18 ? Math.sin((k / 0.18) * Math.PI * 0.5) : (1 - (k - 0.18) / 0.82) ** 1.7)

/** How far along the others at the same cart are: whoever joins pushes in time with them. */
function beatAt(avatar) {
  const lane = laneAt(avatar.z)
  for (const other of avatars) if (other !== avatar && other.was === 'push' && laneAt(other.z) === lane) return other.phase
  return 0
}

const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt))

/** One frame of `avatar`, which has just been put at (x, y, z). */
export function animate(avatar, dt) {
  const { root, body, limbs, roll, anim } = avatar
  root.visible = avatar.visible
  const going = anim === 'push' ? 1 : anim === 'walk' ? Math.min(1, 0.35 + avatar.speed / 12) : 0
  avatar.stride = ease(avatar.stride, going, 10, dt)
  if (anim === 'push') {
    // One step to a push, and the Power comes as often.
    if (avatar.was !== 'push') avatar.phase = beatAt(avatar)
    avatar.phase += (Math.PI / TRAIN_INTERVAL) * dt
    avatar.pushed = (avatar.phase / Math.PI) % 1
    avatar.shove = shoveAt(avatar.pushed)
  } else {
    avatar.phase += (4 + avatar.speed * 0.85) * dt * (going > 0 ? 1 : 0)
    avatar.shove = 0
  }
  avatar.was = anim
  avatar.thrown = anim === 'throw' ? avatar.thrown + dt : 0

  // The sushi grows by eye, and turns by the metres it rolls.
  const r = roll.hidden ? 0 : rollRadius(roll.rice)
  roll.r = r < roll.r * 0.5 ? r : ease(roll.r, r, 7, dt)
  if (roll.r < 0.05) roll.r = 0
  const holding = roll.r > 0 && anim !== 'push'
  if (holding) roll.spin += (avatar.speed * dt) / roll.r
  avatar.raise = ease(avatar.raise, holding ? avatar.raised : 0, 16, dt)
  // Up round your shoulders, from the floor in front of you to over your head.
  const up = Math.sin(avatar.raise * Math.PI * 0.5)
  const ahead = rollAhead(roll.r) * Math.cos(avatar.raise * Math.PI * 0.5) + 0.1 * up
  roll.x = avatar.x + Math.sin(avatar.yaw) * ahead
  roll.z = avatar.z + Math.cos(avatar.yaw) * ahead
  roll.y = Math.max(avatar.y, groundAt(roll.x, roll.z)) + roll.r + (Math.max(2.5, avatar.hat.position.y) + avatar.hatTall) * up

  avatar.emoteAge += dt
  avatar.posed = ease(avatar.posed, avatar.emote ? 1 : 0, 9, dt)
  strikePose(avatar, holding, dt)

  root.position.set(avatar.x, avatar.y, avatar.z)
  root.rotation.y = avatar.yaw
  body.position.set(pose.side, pose.lift, pose.ahead)
  body.rotation.set(pose.lean, pose.turn, pose.tilt)
  body.scale.set(pose.wide, pose.tall, pose.wide)
  for (let i = 0; i < 4; i += 1) limbs[i].set(pose.limbs[i * 2], pose.limbs[i * 2 + 1])
}
