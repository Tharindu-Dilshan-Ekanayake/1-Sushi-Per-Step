import { Mesh } from 'three'

import { GATE, TRACK } from '@shared/world'

import { runtime } from './runtime'
import { createAvatar, putOn, takeOff } from './avatar/avatars'
import { avatarMaterial } from './avatar/avatarMaterial'
import { hatMaterial } from './avatar/hats'

/**
 * What a PERFECT throw gets before it flies: a short film, in the place where you stand. All of
 * it follows from `flight.show` and `flight.age`, so a tap can jump ahead in it and nothing is
 * left behind when it's cut short. Only what's drawn moves: you stay on the line for everybody
 * else, and the throw is the one the server has already settled.
 *
 * `hit` is the moment it's struck, when everything goes black for a blink; at `over` it flies.
 * `words` are what's on the screen from when until when, `cues` its sounds (audio/sfx.js).
 */
export const SHOWS = {
  clones: {
    hit: 3.2,
    over: 3.45,
    words: [
      { from: 1.5, to: 1.88, text: 'TRIPLE!', left: '26%', bottom: '22%' },
      { from: 1.88, to: 2.26, text: 'CLONE!', left: '34%', bottom: '19%' },
      { from: 2.26, to: 2.74, text: 'KICK!', left: '42%', bottom: '16%' },
      { from: 3.2, to: 9, text: 'TRIPLE CLONE KICK!!', title: true },
    ],
    cues: [[0.7, 'whoosh'], [0.95, 'pop'], [1.1, 'pop'], [1.5, 'whoosh'], [1.86, 'whoosh'], [2.22, 'whoosh'], [2.85, 'whoosh'], [3.2, 'impact']],
  },
  punch: {
    hit: 3.1,
    over: 3.35,
    words: [
      { from: 1.45, to: 2.45, text: 'MEGA…', left: '20%', bottom: '18%' },
      { from: 3.1, to: 9, text: 'MEGA SUSHI PUNCH!!', title: true },
    ],
    cues: [[0.7, 'whoosh'], [1.35, 'charge'], [3.02, 'whoosh'], [3.1, 'impact']],
  },
}
const KINDS = Object.keys(SHOWS)
/** What still goes on of it once the sushi flies (s). */
export const TAIL = 1.1

const { flight } = runtime
/** Where it plays: you, the height it's held at, the side the camera is on, where it's kicked, and from where punched. */
const stage = { x: 0, z: 0, y: 0, ahead: 0, dir: 1, kicked: 0, kickedX: 0, punched: 0 }
let last = Math.floor(Math.random() * KINDS.length)

const clamp = (k) => Math.min(1, Math.max(0, k))
const smooth = (k) => k * k * (3 - 2 * k)
/** How far `t` is between `from` and `to`, 0 to 1. */
const span = (t, from, to) => clamp((t - from) / (to - from))
const mix = (a, b, k) => a + (b - a) * k

/** Whether there's any of it to be seen now. */
export const showing = () => flight.phase === 'show' || (flight.phase === 'fly' && flight.show !== '' && flight.age < TAIL)

// --- Your doubles ---------------------------------------------------------------------

export const clones = [createAvatar(), createAvatar()]
for (const clone of clones) {
  clone.visible = false
  clone.anim = 'act'
}

const skinOf = (avatar) => avatar.body.children.find((c) => c.isMesh)

export function undressClones() {
  for (const clone of clones) {
    clone.visible = false
    const skin = skinOf(clone)
    if (!skin) continue
    clone.body.remove(skin)
    // The shape and the picture on it are yours.
    skin.material.dispose()
    if (clone.hat.children.length) takeOff(clone, clone.hat.children[0])
  }
}

/** They look like you do now, hat and all. */
function dressClones() {
  undressClones()
  const { avatar } = runtime
  const skin = skinOf(avatar)
  if (!skin) return
  for (const clone of clones) {
    const mesh = new Mesh(skin.geometry, avatarMaterial(skin.material.map, clone.limbs, skin.userData.pivots))
    mesh.castShadow = skin.castShadow
    mesh.renderOrder = skin.renderOrder
    clone.body.add(mesh)
    clone.hat.position.copy(avatar.hat.position)
    const hat = avatar.hat.children[0]
    if (hat) putOn(clone, new Mesh(hat.geometry, hat.material))
  }
}

/** 0 = a black shape, 1 = as they are, more = lit up white. */
function tint(avatar, light) {
  const skin = skinOf(avatar)
  if (skin) skin.material.color.setScalar(light)
}

// --- The films ------------------------------------------------------------------------

/** Begins the next one, with the sushi over your head. Never the same twice running. */
export function startShow() {
  last = (last + 1) % KINDS.length
  flight.show = KINDS[last]
  const { x, z } = runtime.player.mover
  stage.x = x
  stage.z = z
  stage.y = flight.y
  stage.ahead = flight.z
  stage.dir = x > 2 ? -1 : 1
  stage.kicked = z - 10.5 - flight.full
  // Clear of the walls and the food along them.
  stage.kickedX = Math.max(-7, Math.min(7, x))
  // Far enough back for what comes down in front of you to miss the gate.
  stage.punched = Math.max(z, GATE.z + 2.6 + flight.full * 2)
  if (flight.show === 'clones') dressClones()
}

function place(avatar, x, y, z, act, age) {
  avatar.x = x
  avatar.y = y
  avatar.z = z
  avatar.yaw = Math.PI
  avatar.anim = 'act'
  avatar.act = act
  avatar.actAge = age
}

/** The three kick it here: how far round its back, from level with its middle, in the order below. */
const KICKED_AT = [0.3, -0.45, 1.05]
const KICKER_X = [0, 0.7, -0.7]
/** Each one's leap on the way there: when, and how long it lasts. */
const leapAt = (i) => 1.5 + i * 0.36
const LEAP = 0.44

/** Kicker `i` (0 is you) at `t`. */
function kick(avatar, i, t, past) {
  const { x, z, kicked, kickedX } = stage
  const r = flight.full
  const back = kicked + r
  const lineX = x - stage.dir * i * 0.9
  const lineZ = z - i * 2.6
  if (t < 2.75) {
    const k = span(t, leapAt(i), leapAt(i) + LEAP)
    // Out of you, into line.
    const out = i ? smooth(span(t, 0.85 + i * 0.15, 1.1 + i * 0.15)) : 1
    const act = k > 0 && k < 1 ? 'kick' : t < 0.7 ? 'hold' : i === 0 && t < 1.15 ? 'toss' : 'ready'
    place(avatar, mix(mix(x, lineX, out), kickedX + (i - 1) * 1.5, k), 4 * k * (1 - k) * 1.5, mix(mix(z, lineZ, out), back + 1.7, k), act, act === 'toss' ? t - 0.7 : t)
    return
  }
  // All together now.
  const a = KICKED_AT[i]
  const k = span(t, 2.85, 3.2)
  const atY = Math.max(i * 0.35, r + Math.sin(a) * r - 0.95)
  const atZ = kicked + Math.cos(a) * r + 0.15
  const x1 = kickedX + KICKER_X[i]
  if (past < 0) {
    place(avatar, x1, atY * Math.sin(k * Math.PI * 0.5), mix(back + 4.2 + i * 1.3, atZ, k), k > 0 ? 'kick' : 'ready', t)
    return
  }
  const y = Math.max(0, atY + past * 4 - past * past * 17)
  place(avatar, x1, y, atZ + Math.min(past, 0.75) * 5.5, y > 0 ? 'fall' : 'ready', past)
}

/** One frame of it: you, your doubles and the sushi. `past` is how long it has been flying. */
export function playShow(me) {
  const flying = flight.phase === 'fly'
  const { show, full: r } = flight
  const { hit, over } = SHOWS[show]
  const t = flying ? over : flight.age
  const past = flying ? flight.age : -1
  const { x, z } = stage
  const black = !flying && t >= hit
  if (show === 'clones') {
    kick(me, 0, t, past)
    clones.forEach(playClone)
    if (!flying) {
      const k = span(t, 0.75, 1.3)
      flight.x = mix(x, stage.kickedX, k)
      flight.z = mix(stage.ahead, stage.kicked, k)
      flight.y = mix(stage.y, r, k) + 4 * k * (1 - k) * 2.4
      flight.spin = k * 2.2
    }
  } else {
    const { punched } = stage
    const low = Math.max(r, 1.45)
    // A big one is hit from the air.
    const leap = (low - 1.45) * 0.75
    if (t < 0.7) place(me, x, 0, z, 'hold', t)
    else if (t < 1.35) place(me, x, 0, z, 'toss', t - 0.7)
    else if (t < 2.65) place(me, x, 0, punched, 'charge', t)
    else if (t < hit - 0.08) place(me, x, leap * smooth(span(t, hit - 0.35, hit - 0.08)), punched, 'wind', t)
    else place(me, x, flying ? Math.max(0, leap - past * past * 16) : leap, punched, 'punch', flying ? 1 : t - hit + 0.08)
    if (!flying) {
      const up = span(t, 0.75, 1.35)
      const down = span(t, 2.45, hit)
      flight.x = x
      flight.z = t < 1.35 ? stage.ahead + Math.max(0, r - 3.2) * up : punched - r - 1.35
      flight.y = down > 0 ? mix(low + 11, low, down * down) : mix(stage.y, stage.y + 11, 1 - (1 - up) ** 2)
      flight.spin = t * 2
    }
  }
  if (!flying) flight.using = black ? 'shade' : flight.result.using
  tint(me, black ? 0 : 1)
  hatMaterial().color.setScalar(black ? 0 : 1)
}

function playClone(clone, i) {
  const { over, hit } = SHOWS.clones
  const flying = flight.phase === 'fly'
  const t = flying ? over : flight.age
  const past = flying ? flight.age : -1
  const born = 1 + i * 0.15
  clone.visible = t >= born && past < 0.7
  kick(clone, i + 1, t, past)
  clone.root.scale.setScalar(past > 0 ? 1 - smooth(span(past, 0.35, 0.7)) || 0.001 : 1)
  tint(clone, !flying && t >= hit ? 0 : 1 + 6 * (1 - span(t, born, born + 0.3)))
}

/** Everything as it was. */
export function endShow() {
  const { avatar } = runtime
  tint(avatar, 1)
  hatMaterial().color.setScalar(1)
  undressClones()
}

// --- The camera -----------------------------------------------------------------------

/** As far to the side as it goes, by the track. */
const WALL = TRACK.half - 2.4

/** Whether it stays where it is a moment longer: until the view from behind is past the gate. */
export const lingers = () => flight.phase === 'fly' && flight.show !== '' && flight.age < 0.7 && flight.z + 12 + flight.full * 2.4 > GATE.z

/**
 * Where the camera is and what it looks at. Returns which shot it is: another number is a cut,
 * but for the first, which grows out of the view you had.
 */
export function shootShow(target, want, narrow) {
  const { x, z, kicked, kickedX, punched, dir } = stage
  const { full: r, show } = flight
  const { hit, over } = SHOWS[show]
  const t = flight.phase === 'fly' ? over : flight.age
  const off = narrow ? 1.7 : 1
  const shake = t > hit ? Math.sin(t * 90) * 0.16 * (1 - span(t, hit, hit + 0.25)) : 0
  if (t < (show === 'clones' ? 1.42 : 0.7)) {
    const near = 1 - 0.16 * smooth(span(t, 0, 0.6))
    target.set(x * 0.7, 1.9 + r, z - 9 - r * 2)
    want.set(x + ((narrow ? 1.5 : 4.5) + r * 1.5) * near, (4.4 + r * 1.3) * near, z + (8.5 + r * 2.9) * near)
    return 0
  }
  // From the side: they and the sushi, and what's behind it down the track to the right.
  const wide = (7.4 + r * 2.5) * off
  // (Not into the wall along it.)
  const side = Math.max(-WALL, Math.min(WALL, (show === 'clones' ? kickedX : x) + dir * wide))
  if (show === 'clones') {
    if (t < 2.75) {
      const k = smooth(span(t, 1.5, 2.7))
      const f = mix(z + 1, kicked + r + 3, k)
      const across = mix(x, kickedX, k)
      target.set(across, 1.7 + r * 0.25, f - 3.2)
      want.set(across + dir * 6 * off, 2.7, f + 4.4 * off)
      return 1
    }
    target.set(kickedX, r * 0.95 + 0.7, kicked + r * 0.35 + 0.6 + shake)
    want.set(side, r * 0.9 + 1.4 + shake, kicked + r * 0.35 + 2.4)
    return 2
  }
  if (t < 1.35) {
    const k = smooth(span(t, 0.7, 1.35))
    target.set(x, mix(3, flight.y, 0.72), z - 2.4 - r)
    want.set(x + dir * 2.6, 1.5, z + 5.5 + r * 1.7 - k)
    return 0
  }
  if (t < 2.45) {
    const k = span(t, 1.35, 2.45)
    target.set(x - dir * 0.3, 1.95, punched)
    want.set(x + dir * (1.9 - k * 0.5) * off, 1.15, punched - (5.6 - k * 1.1) * off)
    return 3
  }
  target.set(x, Math.max(r, 1.45) * 0.9 + 0.6, punched - r * 0.8 - 0.6 + shake)
  want.set(x + dir * wide, 1.7 + r * 0.7 + shake, punched - r * 0.8 + 1.6)
  return 4
}

// --- What else there is to see --------------------------------------------------------

const YELLOW = 0
const PINK = 1
const WHITE = 2

/** The rings for this frame, by `ring(x, y, z, radius, thickness, colour, lying)`. */
export function showRings(ring) {
  const { show, full: r, age } = flight
  const { hit, over } = SHOWS[show]
  const flying = flight.phase === 'fly'
  const t = flying ? over + age : age
  const { x, punched } = stage
  if (show === 'punch' && !flying && t > 1.35 && t < hit) {
    for (let i = 0; i < 2; i += 1) {
      const k = (t * 1.5 + i * 0.5) % 1
      ring(x, 0.12, punched, 0.7 + k * 2.6, 0.3 * (1 - k), i ? PINK : YELLOW, 'floor')
    }
  }
  const back = show === 'clones' ? stage.kicked + r : punched - 1.2
  const high = Math.max(r, 1.5)
  for (let i = 0; i < 3; i += 1) {
    const k = span(t, hit + i * 0.07, hit + 0.42 + i * 0.09)
    if (k > 0 && k < 1) ring(show === 'clones' ? stage.kickedX : x, high, back, (1.4 + r) * 3.4 * Math.sqrt(k), 0.2 * (1 - k), i, 'camera')
  }
  if (!flying) return
  // The air it leaves standing behind it.
  for (let i = 0; i < 3; i += 1) {
    const k = span(age, i * 0.09, 0.6 + i * 0.16)
    if (k > 0 && k < 1) ring(flight.x, flight.y, flight.z + r + 0.6 + i * 1.7, r * 1.1 + 0.3 + k * 1.8, 0.26 * (1 - k), WHITE, 'track')
  }
}

/** The light rising round you as you gather your strength: `beam(x, z, width, height, colour)`. */
export function showBeams(beam, many) {
  const { show, age: t, phase } = flight
  if (show !== 'punch' || phase !== 'show' || t < 1.35 || t > SHOWS.punch.hit) return
  const on = span(t, 1.35, 1.6)
  for (let i = 0; i < many; i += 1) {
    const a = (i / many) * Math.PI * 2 + 0.5
    const far = 2 + (i % 3) * 0.6
    beam(stage.x + Math.sin(a) * far, stage.punched + Math.cos(a) * far, on * (0.13 + 0.07 * Math.sin(t * 17 + i * 2)), 13, i % 2 ? PINK : YELLOW)
  }
}

const ROCKS = 10
const BOLTS = [[1.5, 0.3], [-1.35, -0.5]]
/** Stones that lift off the floor meanwhile, and a spark now and then, made of the boxes pets are. */
export function showRocks(root, box, stone, spark) {
  if (!showing() || flight.show !== 'punch') return
  const { hit, over } = SHOWS.punch
  const t = flight.phase === 'fly' ? over + flight.age : flight.age
  const gone = span(t, hit, hit + 0.45)
  if (t < 1.35 || gone >= 1) return
  const size = 1 - gone
  root(stage.x, 0, stage.punched, 0, 1)
  for (let i = 0; i < ROCKS; i += 1) {
    const a = i * 2.4 + 0.9
    const far = 1.5 + (i % 3) * 0.55 + gone * 7
    const big = (0.24 + ((i * 7) % 5) * 0.07) * size
    const rise = Math.min(t, hit) - 1.35 - (i % 4) * 0.12
    if (rise > 0) box(Math.sin(a) * far, rise * (0.7 + (i % 3) * 0.35) - 0.1, Math.cos(a) * far, big, big, big, stone, t * 1.3 + i, i)
  }
  if (gone > 0 || Math.floor(t * 13) % 3) return
  const [bx, bz] = BOLTS[Math.floor(t * 5) % 2]
  for (let i = 0; i < 4; i += 1) box(bx + (i % 2 ? 0.14 : -0.14), 0.45 + i * 0.85, bz, 0.08, 1, 0.08, spark, i % 2 ? 0.42 : -0.42)
}
