import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'

import { LEADERBOARDS, LOBBY } from '@shared/world'

import { getBloxityState } from '../bloxity/store'
import { lingers, shootShow } from './cutscenes'
import { placeLocalBubble } from './remote/nameplates'
import { runtime } from './runtime'

const MIN_DISTANCE = 5
const MAX_DISTANCE = 30

// Pitch limits, in radians: never from under the floor.
const MIN_PITCH = -0.1
const MAX_PITCH = 1.25

const DRAG_SENSITIVITY = 0.005
const TOUCH_SENSITIVITY = 0.007
const ZOOM_SENSITIVITY = 0.012

// Higher = snappier. Framerate-independent via the exp() smoothing below.
const LOOK_SMOOTHING = 11
/** How fast it swings round behind you as you walk. */
const TURN = 0.9
/** Turning by itself waits this long after you last turned it (ms). */
const HANDS_OFF_MS = 1800

const _target = new Vector3()
const _want = new Vector3()

/** The short way round from angle `a` to `b`. */
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/**
 * Third-person orbit camera around the player.
 *
 * Mouse: drag (either button) orbits, wheel zooms. Touch: one-finger drag orbits (the
 * joystick owns the left side of the screen as a separate element), pinch zooms.
 *
 * It backs off as your sushi grows, swings round behind you as you walk, and goes along with
 * what you throw. Drag speed is scaled by the player's Bloxity camera_sensitivity setting.
 * Also places your own chat bubble each frame, once the camera has moved.
 */
/** As far south, and to either side, as the camera goes. */
const BACK = LEADERBOARDS[0].z - 2.6
const SIDE = LOBBY.maxX - 1.5

export function FollowCamera() {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const lookAt = useRef(new Vector3())
  const initialised = useRef(false)
  /** What it's on (you, the line, the flying sushi), and how far it is from the last (0-1). */
  const shownMode = useRef(0)
  const swing = useRef(1)

  useEffect(() => {
    const el = gl.domElement
    if (!el) return undefined

    /** pointerId -> last { x, y } */
    const pointers = new Map()
    let pinchDistance = 0

    const orbit = runtime.camera

    const onPointerDown = (e) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      el.setPointerCapture?.(e.pointerId)
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        pinchDistance = Math.hypot(a.x - b.x, a.y - b.y)
      }
    }

    const onPointerMove = (e) => {
      const last = pointers.get(e.pointerId)
      if (!last) return

      if (pointers.size >= 2) {
        last.x = e.clientX
        last.y = e.clientY
        const [a, b] = [...pointers.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        orbit.distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, orbit.distance - (d - pinchDistance) * 0.04))
        pinchDistance = d
        return
      }

      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      last.x = e.clientX
      last.y = e.clientY
      const sensitivity =
        (e.pointerType === 'touch' ? TOUCH_SENSITIVITY : DRAG_SENSITIVITY) * getBloxityState().cameraSensitivity
      orbit.yaw -= dx * sensitivity
      orbit.pitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, orbit.pitch + dy * sensitivity))
      orbit.touchedAt = performance.now()
    }

    const endDrag = (e) => {
      pointers.delete(e.pointerId)
      el.releasePointerCapture?.(e.pointerId)
    }

    const onWheel = (e) => {
      // Without this the page scrolls behind the canvas.
      e.preventDefault()
      orbit.distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, orbit.distance + e.deltaY * ZOOM_SENSITIVITY))
    }

    // Right-dragging otherwise opens the browser context menu mid-orbit.
    const onContextMenu = (e) => e.preventDefault()

    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', endDrag)
    el.addEventListener('pointercancel', endDrag)
    el.addEventListener('contextmenu', onContextMenu)
    // passive:false is required for preventDefault() on wheel to take effect.
    el.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerup', endDrag)
      el.removeEventListener('pointercancel', endDrag)
      el.removeEventListener('contextmenu', onContextMenu)
      el.removeEventListener('wheel', onWheel)
    }
  }, [gl])

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const orbit = runtime.camera
    const { avatar, flight, player } = runtime
    const { position: p } = player
    const { r } = avatar.roll
    const narrow = state.size.width < state.size.height

    const handsOff = performance.now() - orbit.touchedAt > HANDS_OFF_MS
    if (handsOff) {
      // At the gym: behind you and a little to the side. Walking: round behind you, gently.
      if (player.cart >= 0) orbit.yaw += turnTo(orbit.yaw, -Math.PI / 2 + 0.45) * (1 - Math.exp(-3 * delta))
      else if (player.speed > 2 && !flight.phase) {
        const off = turnTo(orbit.yaw, avatar.yaw + Math.PI)
        // (Not when you walk towards the camera: it would never stop turning.)
        if (Math.abs(off) < 2.2) orbit.yaw += off * (1 - Math.exp(-TURN * delta))
      }
    }

    let mode = flight.phase === '' ? 0 : flight.phase === 'aim' || flight.phase === 'wait' ? 1 : 2
    if (flight.phase === 'show' || lingers()) mode = 10 + shootShow(_target, _want, narrow)
    else if (mode === 1) {
      // Over your shoulder, down the track, with room for the sushi over your head.
      _target.set(p.x * 0.7, 0.9 + r * 0.95, p.z - 9 - r * 2)
      _want.set(p.x + (narrow ? 1.5 : 4.5) + r * 1.5, 4.4 + r * 1.3, p.z + 8.5 + r * 2.9)
    } else if (flight.phase) {
      const feast = flight.phase !== 'fly'
      // Nearer as they eat it up.
      const full = feast ? flight.full * 0.35 + flight.r * 0.65 : flight.full
      _target.set(flight.x, feast ? 2.9 + full * 0.5 : flight.y, flight.z - (feast ? 0 : 3))
      _want.set(Math.min(16, flight.x + (feast ? 3.2 : 5.5) + full * 1.5), (feast ? 5 : 4.5) + full * 1.3, flight.z + (feast ? 8.4 : 10) + full * 2.4)
    } else {
      const d = Math.min(MAX_DISTANCE, orbit.distance + r * 2.3)
      const pitch = Math.min(MAX_PITCH, orbit.pitch + r * 0.02)
      const cos = Math.cos(pitch)
      _target.set(p.x, p.y + 2 + r * 0.75, p.z)
      _want.set(_target.x + Math.sin(orbit.yaw) * cos * d, _target.y + Math.sin(pitch) * d, _target.z + Math.cos(orbit.yaw) * cos * d)
    }
    _want.y = Math.max(0.6, _want.y)
    // Never inside the leaderboards or a wall.
    _want.z = Math.min(BACK, _want.z)
    _want.x = Math.max(-SIDE, Math.min(SIDE, _want.x))

    // Walking it follows you closely; between you and your throw it takes a swing. In a film it cuts.
    if (mode !== shownMode.current) {
      if (mode > 10 || (mode === 2 && shownMode.current >= 10)) orbit.snap = true
      shownMode.current = mode
      swing.current = 0
    }
    swing.current = Math.min(1, swing.current + delta * 1.3)
    const rate = 3.5 + (LOOK_SMOOTHING - 3.5) * swing.current
    if (orbit.snap || !initialised.current) {
      orbit.snap = false
      initialised.current = true
      swing.current = 1
      lookAt.current.copy(_target)
      camera.position.copy(_want)
    } else {
      const k = 1 - Math.exp(-rate * delta)
      lookAt.current.lerp(_target, k)
      camera.position.lerp(_want, k)
    }
    camera.lookAt(lookAt.current)
    camera.updateMatrixWorld()
    placeLocalBubble(camera, state.size.width, state.size.height)
  })

  return null
}

export default FollowCamera
