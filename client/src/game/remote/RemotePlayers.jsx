import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useSyncExternalStore } from 'react'
import { Vector3 } from 'three'

import { emoteById } from '@shared/emotes'
import { groundAt, THROW } from '@shared/world'

import { sfx } from '../../audio/sfx'
import { onRemotePlayersChange, remotePlayers, roster } from '../../net/remotePlayers'
import { getQuality } from '../../store/quality'
import { animate, setEmote, TALL } from '../avatar/avatars'
import { useAvatar, useHat } from '../avatar/useAvatar'
import { showing } from '../cutscenes'
import { hideNameplatesFrom, NAMEPLATE_POOL_SIZE, placeNameplate } from './nameplates'

/** Remote players are drawn this far in the past, so 10 Hz updates interpolate. */
const INTERP_DELAY_MS = 110
/** Somebody new is seen once they're dressed, or after this long as they are (ms). */
const DRESS_MS = 3500
/** How long a thrown sushi stays in sight (s). */
const FLY_SECONDS = 2.4

/** Close enough to hear someone's emote (m). */
const EARSHOT = 16

const _v = new Vector3()

function lerpAngle(a, b, t) {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * t
}

/** Interpolates a remote player to `renderTime`. */
function interpolate(r, renderTime) {
  const { snaps } = r
  if (snaps.length === 0) return
  let i = snaps.length - 1
  while (i > 0 && snaps[i - 1].t > renderTime) i -= 1
  const b = snaps[i]
  const a = snaps[Math.max(0, i - 1)]
  const span = b.t - a.t
  const t = span > 0 ? Math.min(1, Math.max(0, (renderTime - a.t) / span)) : 1
  // Sent home: there at once, not gliding across the map.
  const jumped = Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) > 6
  if (jumped) r.position.set(b.x, b.y, b.z)
  else r.position.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
  r.yaw = lerpAngle(a.r, b.r, t)
  // Drop snapshots we've moved past, keeping one to interpolate from.
  while (snaps.length > 2 && snaps[1].t < renderTime) snaps.shift()
}

/** Puts a name tag over `at`, if it's on screen; returns the next free tag. */
function writeNameplate(plate, name, at, distance, maxDistance, camera, size, uid, line) {
  if (plate >= NAMEPLATE_POOL_SIZE) return plate
  if (distance < maxDistance) {
    _v.copy(at).project(camera)
    if (_v.z < 1) {
      const fade = Math.min(1, (maxDistance - distance) / 6)
      placeNameplate(plate, name, (_v.x * 0.5 + 0.5) * size.width, (-_v.y * 0.5 + 0.5) * size.height, fade, uid, line)
      return plate + 1
    }
  }
  placeNameplate(plate, '', null)
  return plate + 1
}

/** One player, dressed as they are; plain if that can't be had. */
function RemoteAvatar({ player, look, hat }) {
  useAvatar(player.avatar, { equipped: look?.equipped, known: look !== null })
  useHat(player.avatar, hat)
  return <primitive object={player.avatar.root} />
}

/** The sushi they threw, on its way out of sight: how far it really got is between them and the server. */
function flyOff(avatar, dt) {
  const t = avatar.thrownRoll
  t.age += dt
  const speed = 62 * Math.max(0, 1 - t.age / FLY_SECONDS)
  t.z -= speed * dt
  t.spin += (speed * dt) / t.r
  // (From over their head, if that's where they had it.)
  t.y = t.r + Math.max(0, t.high * (1 - t.age / 0.4)) + Math.abs(Math.sin(t.age * 3.4)) * 5 * Math.max(0, 1 - t.age / 1.8)
  if (t.age > FLY_SECONDS) avatar.thrownRoll = null
}

/**
 * Everyone else in the room: moves them by what the network said (their sushi and pets are
 * drawn with yours, by Rolls.jsx and Actors.jsx), and puts their names over them. Nobody past
 * the preset's draw distance is drawn.
 */
export function RemotePlayers() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  // Who is here and what they wear: only changes as people come, go or dress up.
  const players = useSyncExternalStore(onRemotePlayersChange, roster)
  useEffect(() => () => hideNameplatesFrom(0), [])

  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)
    const settings = getQuality()
    const now = performance.now()
    const renderTime = now - INTERP_DELAY_MS
    const filming = showing()
    let plate = 0
    for (const r of remotePlayers.values()) {
      const { avatar } = r
      const { x, z } = r.position
      interpolate(r, renderTime)
      const moved = Math.hypot(r.position.x - x, r.position.z - z)
      r.speed = r.speed * 0.85 + (Math.min(moved, 1) / Math.max(dt, 1e-3)) * 0.15
      avatar.x = r.position.x
      avatar.y = r.position.y
      avatar.z = r.position.z
      avatar.yaw = r.yaw
      avatar.speed = r.speed
      // What they're doing is news from ahead of where they're drawn: their legs go by how they move.
      avatar.raised = r.position.z < THROW.line && r.speed < 0.8 ? 0.9 : 0
      avatar.anim = r.anim === 'push' || r.anim === 'throw' ? r.anim : r.position.y > groundAt(r.position.x, r.position.z) + 0.25 ? 'jump' : r.speed > 0.8 ? 'walk' : 'idle'
      avatar.roll.hidden = r.anim === 'push'

      const distance = camera.position.distanceTo(r.position)
      if (avatar.emote !== r.emote) {
        setEmote(avatar, r.emote)
        if (r.emote && distance < EARSHOT) sfx.emote(r.emote, true)
      }
      r.shown ||= avatar.dressed || now - r.since > DRESS_MS
      // (Nobody walks through the film of your throw.)
      avatar.visible = r.shown && distance < settings.remoteDrawDistance && !(filming && avatar.z < THROW.maxZ + 14)
      avatar.hat.visible = distance < settings.hatDistance
      animate(avatar, dt)
      if (avatar.thrownRoll) flyOff(avatar, dt)
      if (!avatar.visible) continue
      _v.copy(r.position)
      _v.y += TALL + 0.45 + avatar.hatTall
      plate = writeNameplate(plate, r.name, _v, distance, settings.remoteNameDistance, camera, size, r.uid, emoteById(r.emote)?.line)
    }
    hideNameplatesFrom(plate)
  })

  return players.map(({ player, look, hat, key }) => <RemoteAvatar key={key} player={player} look={look} hat={hat} />)
}

export default RemotePlayers
