import { MeshLambertMaterial, Vector3 } from 'three'

/** Shoulders and hips on the standard avatar, in its own units (left is +x). */
export const PIVOTS = [
  [2, 4.2, 0.4],
  [-2, 4.2, 0.4],
  [0.6, 2.4, 0],
  [-0.6, 2.4, 0],
]

const head = /* glsl */ `
  attribute float aLimb;
  uniform vec3 uPivot[4];
  uniform vec2 uLimb[4];
  vec3 limbTurn(vec3 p, vec2 a) {
    float c = cos(a.x);
    float s = sin(a.x);
    p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
    c = cos(a.y);
    s = sin(a.y);
    return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
  }
`

/**
 * An avatar's material: its texture, and arms and legs that turn about their joints by the
 * angles in `limbs` (avatars.js). `aLimb` says which corner is on which: 0 for none of them,
 * else 1 to 4. One shader program for everybody.
 *
 * @param {import('three').Texture} map
 * @param {import('three').Vector2[]} limbs
 * @param {number[][]} pivots
 */
export function avatarMaterial(map, limbs, pivots) {
  const material = new MeshLambertMaterial({ map })
  const uniforms = { uLimb: { value: limbs }, uPivot: { value: pivots.map((p) => new Vector3(...p)) } }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${head}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nint limb = int(aLimb + 0.5) - 1;\nif (limb >= 0) objectNormal = limbTurn(objectNormal, uLimb[limb]);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nif (limb >= 0) transformed = uPivot[limb] + limbTurn(transformed - uPivot[limb], uLimb[limb]);`)
  }
  material.customProgramCacheKey = () => 'avatar-v1'
  return material
}
