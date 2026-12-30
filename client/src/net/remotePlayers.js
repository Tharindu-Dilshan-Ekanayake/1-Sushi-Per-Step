import { Vector3 } from 'three'

import { HAT_IDS, PET_INDEX, RICE_INDEX } from '@shared/balance'
import { emoteId } from '@shared/emotes'
import { THROW } from '@shared/world'

import { avatars, createAvatar } from '../game/avatar/avatars'

/**
 * Other players, as the network last described them. Network callbacks write here;
 * the renderer reads it each frame and interpolates between snapshots, drawing
 * everyone ~110 ms in the past so 10 Hz updates still move smoothly.
 */

/** sessionId -> remote player */
export const remotePlayers = new Map()

const MAX_SNAPSHOTS = 24

const listeners = new Set()
/** Calls `fn` when someone joins, leaves or changes their outfit; returns the undo. */
export function onRemotePlayersChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
/** Who is here and what they wear, as a new list whenever that changes. */
let list = []
export const roster = () => list
function changed() {
  list = [...remotePlayers.values()].map((r) => ({ player: r, look: r.look, hat: r.hat, key: r.sessionId }))
  for (const fn of listeners) fn()
}

export function upsertRemotePlayer(sessionId, state) {
  let r = remotePlayers.get(sessionId)
  let news = false
  if (!r) {
    r = {
      sessionId,
      name: '',
      /** Their verified Bloxity user id ('' for guests): matches Bloxity chat to them. */
      uid: '',
      snaps: [],
      position: new Vector3(state.x, state.y, state.z),
      yaw: state.rotY,
      speed: 0,
      anim: 'idle',
      emote: '',
      /** Here since when, and whether they've been seen yet (RemotePlayers.jsx). */
      since: performance.now(),
      shown: false,
      petsKey: '',
      /** Their avatar's outfit, parsed from `look`; `lookKey` is the raw string. */
      look: null,
      lookKey: '',
      /** The funny hat they wear ('' = none). */
      hat: '',
      avatar: createAvatar(),
    }
    avatars.add(r.avatar)
    remotePlayers.set(sessionId, r)
    news = true
  }
  r.name = state.name
  r.uid = state.uid || ''
  r.anim = state.anim
  r.emote = emoteId(state.emote)
  const { avatar } = r
  const { roll } = avatar
  const rice = Number(state.rice) || 0
  // It was there a moment ago and they're at the line: off down the track with it.
  if (roll.rice > 0 && rice === 0 && roll.r > 0 && state.z < THROW.line + 3) avatar.thrownRoll = { x: roll.x, y: roll.y, z: roll.z, r: roll.r, spin: roll.spin, using: roll.using, high: roll.y - roll.r, age: 0 }
  roll.rice = rice
  roll.using = Object.hasOwn(RICE_INDEX, state.using) ? state.using : 'white'
  if (state.pets !== r.petsKey) {
    r.petsKey = state.pets
    avatar.team = String(state.pets || '').split(',').filter((id) => Object.hasOwn(PET_INDEX, id)).slice(0, 3)
  }
  if (state.look !== r.lookKey) {
    r.lookKey = state.look
    try {
      r.look = state.look ? JSON.parse(state.look) : null
    } catch {
      r.look = null
    }
    news = true
  }
  const hat = HAT_IDS.includes(state.hat) ? state.hat : ''
  if (hat !== r.hat) {
    r.hat = hat
    news = true
  }
  const last = r.snaps[r.snaps.length - 1]
  if (!last || last.x !== state.x || last.y !== state.y || last.z !== state.z || last.r !== state.rotY) {
    r.snaps.push({ t: performance.now(), x: state.x, y: state.y, z: state.z, r: state.rotY })
    if (r.snaps.length > MAX_SNAPSHOTS) r.snaps.shift()
  }
  if (news) changed()
}

export function removeRemotePlayer(sessionId) {
  const r = remotePlayers.get(sessionId)
  if (!r) return
  avatars.delete(r.avatar)
  remotePlayers.delete(sessionId)
  changed()
}

export function clearRemotePlayers() {
  for (const id of [...remotePlayers.keys()]) removeRemotePlayer(id)
}
