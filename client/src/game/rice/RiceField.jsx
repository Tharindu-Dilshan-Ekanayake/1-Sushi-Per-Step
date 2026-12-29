import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Color, DataTexture, LinearFilter, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, RedFormat } from 'three'

import { REGROW } from '@shared/balance'
import { FIELD, inField } from '@shared/world'

import { useGame } from '../../store/game'
import { useQuality } from '../../store/quality'
import { lightGLSL, STUD_SCALE, studGLSL } from '../materials'
import { avatars, rollAhead, rollHalf } from '../avatar/avatars'
import { PALETTE } from '../sceneStyle'
import { RICE_COLORS, RICE_TILE, riceGLSL, riceTexture } from './rice'

const SIZE = 128
const W = FIELD.maxX - FIELD.minX
const D = FIELD.maxZ - FIELD.minZ
/** How often the rice grows back a little, and is sent to the GPU (s). */
const STEP = 0.1

/** Where the field has been rolled bare: 255 just now, 0 once it has all grown back. */
const bare = new Uint8Array(SIZE * SIZE)
let busy = false

/** Rolls it bare within `reach` metres of (x, z). */
function clear(x, z, reach) {
  const u = ((x - FIELD.minX) / W) * SIZE
  const v = ((z - FIELD.minZ) / D) * SIZE
  const ru = (reach / W) * SIZE
  const rv = (reach / D) * SIZE
  const v0 = Math.max(0, Math.ceil(v - rv))
  const v1 = Math.min(SIZE - 1, Math.floor(v + rv))
  const u0 = Math.max(0, Math.ceil(u - ru))
  const u1 = Math.min(SIZE - 1, Math.floor(u + ru))
  for (let j = v0; j <= v1; j += 1) {
    for (let i = u0; i <= u1; i += 1) {
      const du = (i - u) / ru
      const dv = (j - v) / rv
      if (du * du + dv * dv <= 1) bare[j * SIZE + i] = 255
    }
  }
}

function fieldMaterial(lit, map) {
  const material = lit ? new MeshLambertMaterial() : new MeshBasicMaterial()
  const uniforms = {
    uRice: { value: riceTexture() },
    uBare: { value: map },
    uGrain: { value: new Color() },
    uDark: { value: new Color() },
    uFleck: { value: new Color() },
    uFloor: { value: new Color(PALETTE.bare) },
  }
  material.userData.uniforms = uniforms
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vField;\nvarying vec3 vLight;\n' + lightGLSL)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvField = transformed.xz;\nvLight = toyLight(vec3(0.0, 1.0, 0.0));`)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec2 vField;
        varying vec3 vLight;
        uniform sampler2D uRice;
        uniform sampler2D uBare;
        uniform vec3 uGrain;
        uniform vec3 uDark;
        uniform vec3 uFleck;
        uniform vec3 uFloor;
        ${studGLSL}
        ${riceGLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        {
          vec2 t = texture2D(uRice, vField / ${RICE_TILE.toFixed(1)}).rg;
          float gone = texture2D(uBare, (vField - vec2(${FIELD.minX.toFixed(1)}, ${FIELD.minZ.toFixed(1)})) / vec2(${W.toFixed(1)}, ${D.toFixed(1)})).r;
          // It comes back grain by grain, the topmost ones first.
          float there = smoothstep(-0.04, 0.02, t.r * 0.4 - gone);
          vec3 floorColor = uFloor * toyStud(vec2(vField.x, -vField.y) * ${STUD_SCALE});
          diffuseColor.rgb = mix(floorColor, riceColor(t, uGrain, uDark, uFleck), gone < 0.004 ? 1.0 : there)${lit ? '' : ' * vLight'};
        }`,
      )
  }
  material.customProgramCacheKey = () => `field-v1-${lit}`
  return material
}

/** Seconds since it last grew back a bit, and the bit of that left over. */
let step = 0
let left = 0

/** `avatar`'s sushi rolls the field bare along its way. */
function follow(avatar) {
  const { roll, track } = avatar
  // Where it touches the floor (or where their first one starts).
  const ahead = rollAhead(roll.r)
  const x = avatar.x + Math.sin(avatar.yaw) * ahead
  const z = avatar.z + Math.cos(avatar.yaw) * ahead
  const on = avatar.anim === 'walk' && avatar.speed > 1 && avatar.y < 0.5 && inField(avatar.x, avatar.z)
  if (on) {
    const reach = Math.max(0.65, rollHalf(roll.r) + 0.1)
    const far = track.on ? Math.hypot(x - track.x, z - track.z) : 0
    // (Further than anyone walks in a frame: they were put there.)
    const steps = far > 4 ? 0 : Math.ceil(far / 0.3)
    for (let i = 1; i < steps; i += 1) clear(track.x + (x - track.x) * (i / steps), track.z + (z - track.z) * (i / steps), reach)
    clear(x, z, reach)
    busy = true
  }
  track.x = x
  track.z = z
  track.on = on
}

/** Everybody's sushi leaves its track; the rest grows back into `map`. */
function rollBare(map, dt) {
  for (const avatar of avatars) follow(avatar)

  step += Math.min(dt, 0.1)
  if (step < STEP || !busy) return
  left += (step * 255) / REGROW
  step = 0
  const less = Math.floor(left)
  left -= less
  busy = false
  for (let i = 0; i < bare.length; i += 1) {
    if (bare[i] === 0) continue
    bare[i] = bare[i] > less ? bare[i] - less : 0
    busy = true
  }
  map.needsUpdate = true
}

/**
 * The field: a bed of whichever rice you use. Everybody's sushi rolls it bare along its way,
 * and within a few seconds it's back. Worked out here from where they walk, nothing is sent;
 * another's track doesn't cost you any rice.
 */
export function RiceField() {
  const lit = useQuality((s) => s.settings.shadows === 'realtime')
  const using = useGame((s) => s.profile.using)

  const { mesh, map } = useMemo(() => {
    bare.fill(0)
    const texture = new DataTexture(bare, SIZE, SIZE, RedFormat)
    texture.minFilter = texture.magFilter = LinearFilter
    texture.needsUpdate = true
    const plane = new PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate((FIELD.minX + FIELD.maxX) / 2, 0, (FIELD.minZ + FIELD.maxZ) / 2)
    const m = new Mesh(plane, fieldMaterial(lit, texture))
    m.receiveShadow = lit
    m.renderOrder = 0.4
    m.matrixAutoUpdate = false
    return { mesh: m, map: texture }
  }, [lit])
  useEffect(
    () => () => {
      mesh.geometry.dispose()
      mesh.material.dispose()
      map.dispose()
    },
    [mesh, map],
  )
  useEffect(() => {
    const { uGrain, uDark, uFleck } = mesh.material.userData.uniforms
    const c = RICE_COLORS[using]
    uGrain.value.copy(c.color)
    uDark.value.copy(c.dark)
    uFleck.value.copy(c.fleck)
  }, [mesh, using])

  useFrame((_state, dt) => rollBare(map, dt))

  return <primitive object={mesh} />
}

export default RiceField
