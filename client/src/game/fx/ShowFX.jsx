import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BufferAttribute, Color, DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, RingGeometry, Vector3 } from 'three'

import { getQuality } from '../../store/quality'
import { animate, avatars } from '../avatar/avatars'
import { clones, endShow, showBeams, showing, showRings, undressClones } from '../cutscenes'

const MAX_RINGS = 8
const MAX_BEAMS = 8
const COLORS = [new Color('#ffd21f'), new Color('#ff5cb4'), new Color('#ffffff')]

const _m = new Matrix4()
const _q = new Quaternion()
const _p = new Vector3()
const _s = new Vector3()
const UP = new Vector3(0, 1, 0)
const SIDE = new Vector3(1, 0, 0)

/** The meshes on screen, how far this frame has filled them, and who's looking. */
let rings = null
let beams = null
let n = 0
let eye = null
let wasOn = false

function ring(x, y, z, radius, thick, color, way) {
  if (n >= MAX_RINGS) return
  if (way === 'camera') _q.copy(eye.quaternion)
  else if (way === 'floor') _q.setFromAxisAngle(SIDE, -Math.PI / 2)
  else _q.identity()
  rings.setMatrixAt(n, _m.compose(_p.set(x, y, z), _q, _s.set(radius, radius, thick)))
  rings.setColorAt(n, COLORS[color])
  n += 1
}

function beam(x, z, wide, high, color) {
  if (n >= MAX_BEAMS) return
  _q.setFromAxisAngle(UP, Math.atan2(eye.position.x - x, eye.position.z - z))
  beams.setMatrixAt(n, _m.compose(_p.set(x, 0.1, z), _q, _s.set(wide, high, 1)))
  beams.setColorAt(n, COLORS[color])
  n += 1
}

function fill(mesh) {
  mesh.count = n
  if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
  n = 0
}

/** Flat rings, solid and unlit. As deep as one is scaled, that much of its radius it's thick. */
function createRings() {
  const g = new RingGeometry(0.5, 1, 40)
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i += 1) {
    const far = Math.hypot(p.getX(i), p.getY(i))
    p.setXYZ(i, p.getX(i) / far, p.getY(i) / far, far < 0.9 ? 1 : 0)
  }
  const material = new MeshBasicMaterial({ side: DoubleSide, fog: false })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      'vec3 transformed = vec3(position.xy * (1.0 - position.z * length(instanceMatrix[2].xyz)), 0.0);',
    )
  }
  material.customProgramCacheKey = () => 'show-ring-v1'
  return new InstancedMesh(g, material, MAX_RINGS)
}

/** Upright light, strong at the floor and gone at the top. */
function createBeams() {
  const g = new PlaneGeometry(1, 1).translate(0, 0.5, 0)
  const p = g.getAttribute('position')
  const colors = new Float32Array(p.count * 4).fill(1)
  for (let i = 0; i < p.count; i += 1) colors[i * 4 + 3] = p.getY(i) > 0.5 ? 0 : 0.8
  g.setAttribute('color', new BufferAttribute(colors, 4))
  return new InstancedMesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false }), MAX_BEAMS)
}

/**
 * What only a PERFECT throw's film has (cutscenes.js): your two doubles, the rings and the light.
 * None of it costs a draw call the rest of the time.
 */
export function ShowFX() {
  const camera = useThree((s) => s.camera)
  const made = useMemo(() => {
    const all = [createRings(), createBeams()]
    for (const mesh of all) {
      // Made with their colours, so that the shader is the right one from the start.
      for (let i = 0; i < mesh.instanceMatrix.count; i += 1) mesh.setColorAt(i, COLORS[2])
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.renderOrder = 3
    }
    return all
  }, [])
  useEffect(() => {
    ;[rings, beams] = made
    for (const clone of clones) avatars.add(clone)
    return () => {
      rings = beams = null
      for (const clone of clones) avatars.delete(clone)
      undressClones()
      for (const mesh of made) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        mesh.dispose()
      }
    }
  }, [made])

  useFrame((_state, rawDelta) => {
    if (!rings) return
    const on = showing()
    if (!on) {
      if (!wasOn) return
      wasOn = false
      endShow()
      rings.count = beams.count = 0
      return
    }
    wasOn = true
    eye = camera
    const dt = Math.min(rawDelta, 0.05)
    animate(clones[0], dt)
    animate(clones[1], dt)
    showRings(ring)
    fill(rings)
    showBeams(beam, getQuality().showBeams)
    fill(beams)
  })

  return (
    <>
      {made.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
      {clones.map((clone) => (
        <primitive key={clone.root.uuid} object={clone.root} />
      ))}
    </>
  )
}

export default ShowFX
