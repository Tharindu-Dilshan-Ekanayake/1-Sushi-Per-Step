/**
 * How a body holds itself: walking, pushing, throwing and each emote (shared/emotes.js). Only
 * angles for the arms and legs the shader turns anyway (avatarMaterial.js) and a move of the
 * whole body, so an emote costs no draw call and no triangle, on any graphics level.
 */

import { RAMP } from '@shared/world'

/**
 * The pose being worked out. `limbs`: for the left arm, right arm, left leg and right leg how
 * far each is turned back (-x is forward and up: -1.57 straight ahead) and out to its side.
 */
export const pose = { limbs: new Float32Array(8), side: 0, lift: 0, ahead: 0, lean: 0, turn: 0, tilt: 0, tall: 1, wide: 1 }

function set(aL, aLo, aR, aRo, lL = 0, lLo = 0, lR = 0, lRo = 0) {
  const { limbs } = pose
  limbs[0] = aL
  limbs[1] = aLo
  limbs[2] = aR
  limbs[3] = aRo
  limbs[4] = lL
  limbs[5] = lLo
  limbs[6] = lR
  limbs[7] = lRo
}

const { sin, cos, abs, PI } = Math

/** How far a push shoves a cart up its treadmill (m), and you with it. */
export const SHOVE = 0.42

const EMOTES = {
  hi(t) {
    set(0.1, 0.08, -0.1, -2.6 - sin(t * 11) * 0.35)
    pose.tilt = sin(t * 5.5) * 0.06
  },
  laugh(t) {
    const j = abs(sin(t * 12))
    set(-0.9, 0.35, -0.9, -0.35)
    pose.lean = -0.25 + j * 0.2
    pose.lift = j * 0.12
  },
  dance(t) {
    const a = sin(t * 8)
    set(-1.4 + a * 1.2, 0.5, -1.4 - a * 1.2, -0.5, a * 0.5, 0, -a * 0.5, 0)
    pose.side = a * 0.25
    pose.lift = abs(cos(t * 8)) * 0.22
    pose.tilt = a * 0.12
    pose.turn = sin(t * 4) * 0.5
  },
  roll(t) {
    const c = (t % 1.1) / 1.1
    set(-2.9, 0.2, -2.9, -0.2, -0.5, 0, -0.5, 0)
    pose.lean = c * c * (3 - 2 * c) * PI * 2
    pose.lift = sin(c * PI) * 1.9 + (1 - cos(pose.lean)) * 0.9
  },
  cry(t) {
    const sob = abs(sin(t * 6))
    set(-2.5, -0.45, -2.5, 0.45)
    pose.lean = 0.3 + sob * 0.12
    pose.lift = sob * 0.04
  },
  angry(t) {
    const s = sin(t * 14)
    set(-1.2 + s * 0.6, 0.2, -1.2 - s * 0.6, -0.2, Math.min(0, s) * 0.9, 0, Math.min(0, -s) * 0.9, 0)
    pose.lean = 0.15
    pose.side = sin(t * 46) * 0.035
  },
  sleep(t) {
    // Flat on its back.
    set(-0.15, 0.35, -0.15, -0.35, 0, 0.12, 0, -0.12)
    pose.lean = -PI / 2
    pose.lift = 0.45
    pose.tall = 1 + sin(t * 1.8) * 0.02
  },
  toot(t) {
    const push = Math.max(0, sin((t - 0.35) * 4.5))
    set(0.5, 0.3, 0.5, -0.3, -0.35, 0.1, -0.35, -0.1)
    pose.lean = 0.45 + push * 0.12
    pose.lift = push * 0.18
  },
}

/** What you do in the film of a PERFECT throw (cutscenes.js), `t` seconds in. */
const ACTS = {
  /** The sushi over your head. */
  hold(t) {
    const j = sin(t * 46) * 0.03
    set(-2.95 + j, 0.12, -2.95 - j, -0.12, -0.12, 0.14, 0.12, -0.14)
  },
  toss(t) {
    const k = Math.min(1, t / 0.3)
    set(-3.1, 0.35, -3.1, -0.35, -0.1, 0.1, 0.1, -0.1)
    pose.lean = -0.2
    pose.lift = sin(k * PI) * 0.7
  },
  /** On your guard, waiting for your turn. */
  ready(t) {
    set(-1.35, 0.25, -0.8, -0.35, -0.35, 0.05, 0.4, -0.05)
    pose.lean = 0.14
    pose.turn = 0.25
    pose.lift = abs(sin(t * 9)) * 0.07
  },
  /** Flying, feet first. */
  kick() {
    set(0.5, 0.7, -0.3, -0.8, 0.1, 0.1, -1.25, 0)
    pose.lean = -0.62
    pose.turn = -0.3
  },
  fall(t) {
    set(-2.4, 0.8, -2.4, -0.8, -0.9, 0.2, -0.4, -0.2)
    pose.lean = -t * 7
    pose.lift = (1 - cos(pose.lean)) * 0.9
  },
  /** Gathering your strength. */
  charge(t) {
    set(-0.55, 0.62, -0.55, -0.62, 0, 0.26, 0, -0.26)
    pose.side = sin(t * 52) * 0.03
    pose.lean = 0.1
    pose.tall = 0.97 + sin(t * 26) * 0.015
  },
  wind() {
    set(-1.4, 0.1, 1.15, -0.2, -0.6, 0.1, 0.6, -0.1)
    pose.turn = -0.75
    pose.lean = -0.06
  },
  punch(t) {
    const k = Math.min(1, t / 0.08)
    set(0.9, 0.3, 1.15 - k * 2.75, 0, -0.75, 0.05, 0.75, -0.05)
    pose.turn = -0.75 + k * 1.2
    pose.lean = k * 0.24
    pose.ahead = k * 0.35
  },
}

const _plain = new Float32Array(8)

/** Works out `avatar`'s pose into `pose`. `holding` = with both hands on a sushi. */
export function strikePose(avatar, holding) {
  const { anim, stride, phase, posed, raise } = avatar
  pose.side = pose.lift = pose.ahead = pose.lean = pose.turn = pose.tilt = 0
  pose.tall = pose.wide = 1
  if (anim === 'act') {
    ACTS[avatar.act](avatar.actAge)
    return
  }
  const step = sin(phase) * stride
  if (anim === 'throw') {
    // Heaved from over the head, the whole body after it, then arms down.
    const t = avatar.thrown
    const up = Math.min(-0.1, -2.95 + Math.max(0, t - 0.05) * 9)
    set(up, 0.1, up, -0.1, -0.7, 0, 0.6, 0)
    pose.lean = t < 0.05 ? -0.2 : Math.max(0, 0.6 - (t - 0.05) * 1.1)
    pose.ahead = Math.min(1, t / 0.12) * 0.3
  } else if (anim === 'jump') {
    set(holding ? -1.7 : -2.6, 0.3, holding ? -1.7 : -2.6, -0.3, 0.5, 0, -0.5, 0)
  } else if (anim === 'push') {
    // Both hands stay on the handles; the body throws itself at them, one leg after the other.
    const { shove } = avatar
    const leg = cos(phase) * (1.5 - 0.5 * cos(phase) ** 2) * stride
    pose.lean = (0.12 + shove * 0.25) * stride
    pose.ahead = (shove * SHOVE - 0.12) * stride
    pose.lift = pose.ahead * RAMP.slope - shove * 0.05
    set(-1.22 - pose.lean, 0.04, -1.22 - pose.lean, -0.04, leg * 0.75 + 0.12, 0, -leg * 0.75 + 0.12, 0)
  } else if (holding) {
    // Hand over hand: they walk up the sushi as it turns.
    set(-1.5 + step * 0.4, 0.05, -1.5 - step * 0.4, -0.05, step * 0.85, 0, -step * 0.85, 0)
    pose.lean = 0.1 + stride * 0.08
    pose.lift = abs(cos(phase)) * 0.08 * stride
    if (raise > 0.01) {
      // Up with it, both arms; it's heavy.
      const { limbs } = pose
      const heavy = sin(performance.now() / 45) * 0.025 * raise
      limbs[0] += (-2.95 + heavy - limbs[0]) * raise
      limbs[2] += (-2.95 - heavy - limbs[2]) * raise
      limbs[5] = 0.14 * raise
      limbs[7] = -0.14 * raise
      pose.lean *= 1 - raise
    }
  } else {
    const breath = sin(performance.now() / 700) * 0.03 * (1 - stride)
    set(-step * 0.9, 0.05 + breath, step * 0.9, -0.05 - breath, step * 0.9, 0, -step * 0.9, 0)
    pose.lift = abs(cos(phase)) * 0.1 * stride
    pose.lean = stride * 0.07
  }
  const emote = posed > 0.02 && EMOTES[avatar.emote || avatar.lastEmote]
  if (!emote) return
  _plain.set(pose.limbs)
  const { lift, lean } = pose
  emote(avatar.emoteAge)
  for (let i = 0; i < 8; i += 1) pose.limbs[i] = _plain[i] + (pose.limbs[i] - _plain[i]) * posed
  pose.side *= posed
  pose.turn *= posed
  pose.tilt *= posed
  pose.lift = lift + (pose.lift - lift) * posed
  pose.lean = lean + (pose.lean - lean) * posed
}
