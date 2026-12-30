import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Matrix4,
  Mesh,
  NearestFilter,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'

import { assetUrls, baseBodyUrl, isRealId, PART_SLOTS, skinCompositeUrl, skinIdOrDefault, WORN_SLOTS } from '../../bloxity/avatarAssets'
import { loadCharacterGLB, loadOBJ, loadPartGLB, loadTexture } from '../../bloxity/avatarLoader'
import { getSDK, safeCall } from '../../bloxity/sdk'
import { applyPart, collectRig } from './avatarRig'
import { avatarMaterial, PIVOTS } from './avatarMaterial'
import { FIRST, TALL } from './avatars'

/**
 * A player's own Bloxity avatar - body, face, clothes, hair, hat and mask - baked once into one
 * mesh with one small texture. Each corner knows which arm or leg it's on, and the shader
 * turns those (avatarMaterial.js): an avatar is a single draw call whatever is worn.
 */

/** Worn on top of the body. The texture has room for three: a mask goes before a back item. */
const WORN = ['hair', 'hat', 'mask', 'back']
/** Each body part's number in `aLimb`. */
const LIMB = { arm_L: 1, arm_R: 2, leg_L: 3, leg_R: 4 }
const limbOfBone = (name) => {
  const m = /^(Arm|Leg)([LR])/.exec(name)
  return m ? LIMB[`${m[1].toLowerCase()}_${m[2]}`] : 0
}

const _v = new Vector3()
const _m = new Matrix4()

/** One texture for all of it: skin, hair, hat and mask in its four quarters. */
function createAtlas(size) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  return canvas
}

function atlasTexture(canvas) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.flipY = false
  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.generateMipmaps = false
  return texture
}

/** Draws `image` into quarter `cell` (0-3) of the atlas. */
function drawCell(canvas, image, cell) {
  const half = canvas.width / 2
  const g = canvas.getContext('2d')
  // Pixel art stays crisp blown up; big textures are smoothed down.
  g.imageSmoothingEnabled = image.width > half
  g.drawImage(image, (cell % 2) * half, (cell >> 1) * half, half, half)
}

/** Moves a geometry's texture coordinates into quarter `cell`, a hair in from its edges. */
function fitUv(geometry, cell) {
  const uv = geometry.getAttribute('uv')
  const inset = 0.002
  for (let i = 0; i < uv.count; i += 3) {
    // Tiled coordinates come back to 0-1, a whole triangle at a time.
    const u0 = Math.floor(Math.min(uv.getX(i), uv.getX(i + 1), uv.getX(i + 2)) + 1e-3)
    const v0 = Math.floor(Math.min(uv.getY(i), uv.getY(i + 1), uv.getY(i + 2)) + 1e-3)
    for (let k = i; k < i + 3; k += 1) {
      const u = Math.min(1 - inset, Math.max(inset, uv.getX(k) - u0))
      const v = Math.min(1 - inset, Math.max(inset, uv.getY(k) - v0))
      uv.setXY(k, (u + (cell % 2)) / 2, (v + (cell >> 1)) / 2)
    }
  }
}

function avatarMesh(geometry, canvas, limbs, pivots) {
  geometry.computeBoundingSphere()
  // Room for arms in the air.
  geometry.boundingSphere.radius *= 1.3
  const mesh = new Mesh(geometry, avatarMaterial(atlasTexture(canvas), limbs, pivots))
  mesh.userData.pivots = pivots
  mesh.castShadow = true
  mesh.renderOrder = FIRST
  return mesh
}

/** Says all of `geometry` is on limb `n` (0 = none). */
function markLimb(geometry, n) {
  geometry.setAttribute('aLimb', new BufferAttribute(new Float32Array(geometry.getAttribute('position').count).fill(n), 1))
  return geometry
}

export function disposeAvatar(mesh) {
  mesh.parent?.remove(mesh)
  mesh.geometry.dispose()
  mesh.material.map?.dispose()
  mesh.material.dispose()
}

/**
 * A plain blocky player for while the real one loads, or if it can't: skin, eyes, a smile,
 * brown hair, a red shirt and blue trousers. Also what gets the avatars' shader compiled
 * before the game starts.
 */
export function createPlainAvatar(limbs) {
  const canvas = createAtlas(64)
  const g = canvas.getContext('2d')
  const fill = (color, x, y, w, h) => {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  fill('#f3d2ae', 0, 0, 32, 32)
  fill('#20222b', 9, 11, 3, 6)
  fill('#20222b', 20, 11, 3, 6)
  fill('#20222b', 12, 22, 8, 2)
  fill('#7a4a22', 32, 0, 32, 32)
  fill('#e8483c', 0, 32, 32, 32)
  fill('#2f5fc4', 32, 32, 32, 32)
  const box = (sx, sy, sz, x, y, z, cell, limb = 0, face = false) => {
    const b = new BoxGeometry(sx, sy, sz).toNonIndexed().translate(x, y, z)
    const uv = b.getAttribute('uv')
    // Only the front (+Z, the box's fifth side) shows the face; the rest is plain.
    for (let i = 0; i < uv.count; i += 1) {
      if (cell === 0 && !(face && i >= 24 && i < 30)) uv.setXY(i, 0.05, 0.05)
      else if (cell === 0) uv.setY(i, 1 - uv.getY(i))
    }
    fitUv(b, cell)
    return markLimb(b, limb)
  }
  const parts = [
    box(1.6, 1.6, 1.5, 0, 5.6, 0, 0, 0, true),
    box(1.8, 0.5, 1.7, 0, 6.35, -0.05, 1),
    box(1.8, 1, 0.4, 0, 5.8, -0.75, 1),
    box(2.5, 2.4, 1.2, 0, 3.6, 0, 2),
    box(1.15, 2.4, 1.2, 1.9, 3.6, 0, 0, 1),
    box(1.15, 2.4, 1.2, -1.9, 3.6, 0, 0, 2),
    box(1.2, 2.4, 1.2, 0.62, 1.2, 0, 3, 3),
    box(1.2, 2.4, 1.2, -0.62, 1.2, 0, 3, 4),
  ]
  const geometry = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  const scale = TALL / 6.4
  geometry.scale(scale, scale, scale)
  return { mesh: avatarMesh(geometry, canvas, limbs, PIVOTS.map((p) => p.map((v) => v * scale))), crown: 6.55 * scale }
}

/** A mesh's triangles as they stand in the rig's rest pose, all on limb `limb`, or each on its bone's. */
function bakeSkinned(mesh, limb) {
  const source = mesh.geometry
  const index = source.index
  const uv = source.getAttribute('uv')
  const skinIndex = source.getAttribute('skinIndex')
  const skinWeight = source.getAttribute('skinWeight')
  const count = index ? index.count : source.getAttribute('position').count
  const boneOf = (v) => {
    let best = 0
    for (let k = 1; k < 4; k += 1) if (skinWeight.getComponent(v, k) > skinWeight.getComponent(v, best)) best = k
    return skinIndex.getComponent(v, best)
  }
  const positions = []
  const uvs = []
  const limbs = []
  for (let i = 0; i < count; i += 3) {
    const tri = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k))
    for (const v of tri) {
      mesh.getVertexPosition(v, _v).applyMatrix4(mesh.matrixWorld)
      positions.push(_v.x, _v.y, _v.z)
      uvs.push(uv ? uv.getX(v) : 0, uv ? uv.getY(v) : 0)
      limbs.push(limb ?? limbOfBone(mesh.skeleton.bones[boneOf(v)]?.name ?? ''))
    }
  }
  if (positions.length === 0) return null
  const out = new BufferGeometry()
  out.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  out.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  out.setAttribute('aLimb', new BufferAttribute(new Float32Array(limbs), 1))
  out.computeVertexNormals()
  return out
}

const trianglesOf = (geometry) => (geometry.index ?? geometry.getAttribute('position')).count / 3

/** Everything in a loaded OBJ, placed by `matrix`, as one plain geometry. */
function bakeItem(object, matrix, most) {
  const parts = []
  let triangles = 0
  object.updateMatrixWorld(true)
  object.traverse((child) => {
    if (!child.isMesh) return
    const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone()
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    if (!g.getAttribute('uv')) g.setAttribute('uv', new BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2))
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    g.applyMatrix4(_m.multiplyMatrices(matrix, child.matrixWorld))
    triangles += g.getAttribute('position').count / 3
    parts.push(g)
  })
  if (parts.length === 0 || triangles > most) return null
  return markLimb(parts.length === 1 ? parts[0] : mergeGeometries(parts, false), 0)
}

/** The player's own uploaded character, if they wear one: { info, scene } or null. */
async function customCharacter(equipped, local) {
  if (!isRealId(equipped?.characterId)) return null
  const avatar = getSDK()?.avatar
  const describe = local ? avatar?.getCharacter : avatar?.getCharacterFor
  if (typeof describe !== 'function') return null
  const info = await Promise.resolve(safeCall(describe.bind(avatar), equipped)).catch(() => null)
  const scene = info?.glbUrl ? await loadCharacterGLB(info.glbUrl) : null
  return scene ? { info, scene } : null
}

/** The standard body's skin, with the face, shirt and trousers drawn on. */
async function loadSkin(equipped) {
  const composite = skinCompositeUrl(equipped)
  return (composite && (await loadTexture(composite))) || loadTexture(assetUrls.skinTexture(skinIdOrDefault(equipped?.skinId)))
}

/**
 * Loads and bakes the avatar wearing `equipped`. Resolves to `{ mesh, crown }` (standing on
 * its feet, facing +Z; `crown` is how high the top of the head is), or null if it can't be
 * had - then the plain one stays.
 *
 * @param {{ equipped?: object, local?: boolean, atlas?: number,
 *           itemTriangles?: number, avatarTriangles?: number, limbs: object[] }} options `itemTriangles`: a worn item with
 *   more isn't worn: one hat mustn't outweigh the lobby. `avatarTriangles`: the same for
 *   everything on a player together, the hat and hair first.
 */
export async function loadAvatar({ equipped, local = false, atlas = 512, itemTriangles = 4000, avatarTriangles = 9000, limbs }) {
  const custom = await customCharacter(equipped, local)
  // All asked for at once: on a phone network each round trip counts.
  const loads = custom ? [] : Object.entries(PART_SLOTS).filter(([, { idKey }]) => isRealId(equipped?.[idKey])).map(([slot, { idKey }]) => [slot, loadPartGLB(assetUrls.part(slot, equipped[idKey]))])
  const loadingSkin = custom ? null : loadSkin(equipped)
  const loadingWorn = Promise.all(
    WORN.filter((slot) => isRealId(equipped?.[WORN_SLOTS[slot].idKey])).slice(0, 3).map(async (slot) => {
      const cfg = WORN_SLOTS[slot]
      const id = equipped?.[cfg.idKey]
      const [object, texture] = await Promise.all([loadOBJ(cfg.mesh(id)), loadTexture(cfg.texture(id))])
      return object && texture?.image ? { slot, object, texture } : null
    }),
  )
  const base = custom?.scene ?? (await loadPartGLB(baseBodyUrl()))
  if (!base) return null

  const model = cloneSkeleton(base)
  const rig = collectRig(model)
  if (!rig.skeleton) return null
  for (const [slot, loading] of loads) applyPart(rig, slot, await loading)

  let skin
  if (custom) skin = custom.info?.textureUrl ? await loadTexture(custom.info.textureUrl) : (rig.skinnedMeshes[0]?.material?.map ?? null)
  else skin = await loadingSkin
  if (!skin?.image) return null
  const worn = await loadingWorn

  model.updateMatrixWorld(true)
  const canvas = createAtlas(atlas)
  drawCell(canvas, skin.image, 0)
  const parts = []
  if (custom) {
    for (const mesh of rig.skinnedMeshes) {
      const part = bakeSkinned(mesh)
      if (part) parts.push(part)
    }
  } else {
    for (const slot of Object.keys(PART_SLOTS)) {
      const part = rig.partMeshes[slot] && bakeSkinned(rig.partMeshes[slot], LIMB[slot] ?? 0)
      if (part) parts.push(part)
    }
  }
  if (parts.length === 0) return null
  let left = avatarTriangles - parts.reduce((sum, part) => sum + trianglesOf(part), 0)
  // An uploaded character that's too heavy for the lobby: the plain one stays.
  if (left < 0) return null
  // The bare body sets the size and where the middle is.
  let minY = Infinity
  let maxY = -Infinity
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const part of parts) {
    fitUv(part, 0)
    part.computeBoundingBox()
    const { min, max } = part.boundingBox
    minY = Math.min(minY, min.y)
    maxY = Math.max(maxY, max.y)
    minX = Math.min(minX, min.x)
    maxX = Math.max(maxX, max.x)
    minZ = Math.min(minZ, min.z)
    maxZ = Math.max(maxZ, max.z)
  }

  const accessoryMatrix = custom && getSDK()?.avatar?.characterAccessoryMatrix
  worn.forEach((item, i) => {
    const cfg = item && WORN_SLOTS[item.slot]
    const bone = cfg && rig.bones[cfg.bone]?.bone
    if (!bone) return
    const placed = new Matrix4().copy(bone.matrixWorld)
    const fitted = accessoryMatrix ? safeCall(accessoryMatrix.bind(getSDK().avatar), custom.info, cfg.bone) : null
    if (Array.isArray(fitted) && fitted.length === 16) placed.multiply(new Matrix4().fromArray(fitted)).multiply(new Matrix4().makeTranslation(...cfg.model))
    else placed.multiply(new Matrix4().makeTranslation(...cfg.local))
    const part = bakeItem(item.object, placed, Math.min(itemTriangles, left))
    if (!part) return
    left -= trianglesOf(part)
    drawCell(canvas, item.texture.image, i + 1)
    fitUv(part, i + 1)
    parts.push(part)
  })

  const geometry = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  if (!geometry) return null
  const scale = TALL / Math.max(1e-3, maxY - minY)
  const middle = [-(minX + maxX) / 2, -minY, -(minZ + maxZ) / 2]
  geometry.translate(...middle)
  geometry.scale(scale, scale, scale)
  geometry.computeBoundingBox()
  // Shoulders and hips: where the bones are, on a character of their own.
  const pivots = ['ArmL1', 'ArmR1', 'LegL1', 'LegR1'].map((name, i) => {
    const bone = custom && rig.bones[name]?.bone
    const at = bone ? _v.setFromMatrixPosition(bone.matrixWorld).toArray() : PIVOTS[i]
    return at.map((v, k) => (v + middle[k]) * scale)
  })
  // On its hair or its own hat, but not up on a long spike of it.
  const crown = Math.min(TALL + 0.35, Math.max(TALL - 0.1, geometry.boundingBox.max.y - 0.03))
  return { mesh: avatarMesh(geometry, canvas, limbs, pivots), crown }
}
