import { CanvasTexture, Color, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, RepeatWrapping } from 'three'

import { mulberry32 } from '@shared/rng'

import { RICES } from '@shared/balance'

import { getQuality } from '../../store/quality'
import { lightGLSL } from '../materials'

/**
 * Rice, everywhere there is some: one small texture of grains, coloured in the shader. Red is
 * how light a grain is (nothing between them), green the few of another colour. So twelve
 * kinds of rice, on the field, on every sushi and in the shop, share the one texture.
 */

/** Metres one tile of the texture covers. */
export const RICE_TILE = 8
const GRAINS = 420

let texture = null

function drawGrains(canvas) {
  const size = canvas.width
  const ctx = canvas.getContext('2d')
  const rand = mulberry32(7)
  const unit = size / 256
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < GRAINS; i += 1) {
    const x = rand() * size
    const y = rand() * size
    const turn = rand() * Math.PI
    const long = (10 + rand() * 4) * unit
    const wide = (5 + rand() * 1.6) * unit
    const light = Math.round(190 + (i / GRAINS) * 45 + rand() * 20)
    const odd = rand() < 0.1 ? 1 : 0
    // Again over each edge it hangs off, so the tile repeats without a seam.
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        if (x + dx < -long || x + dx > size + long || y + dy < -long || y + dy > size + long) continue
        const grain = (shade, k, up) => {
          ctx.fillStyle = `rgb(${shade}, ${odd * 255}, 0)`
          ctx.beginPath()
          ctx.ellipse(x + dx, y + dy - up, long * k, wide * k, turn, 0, Math.PI * 2)
          ctx.fill()
        }
        grain(Math.round(light * 0.55), 1.12, 0)
        grain(Math.round(light * 0.86), 0.98, 0.3 * unit)
        grain(light, 0.72, 0.9 * unit)
      }
    }
  }
}

/** The grains. Drawn once; gone with the view it was made for. */
export function riceTexture() {
  if (!texture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = getQuality().riceTexture
    drawGrains(canvas)
    texture = new CanvasTexture(canvas)
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.minFilter = LinearMipmapLinearFilter
    texture.magFilter = LinearFilter
    texture.anisotropy = 2
  }
  return texture
}
export function disposeRice() {
  texture?.dispose()
  texture = null
}

/** The three colours of each rice, by id. */
export const RICE_COLORS = Object.fromEntries(RICES.map((r) => [r.id, { color: new Color(r.color), dark: new Color(r.dark), fleck: new Color(r.fleck) }]))
/** A sushi as a black shape, for the moment it's struck. */
RICE_COLORS.shade = { color: new Color('#0d0b12'), dark: new Color('#0d0b12'), fleck: new Color('#0d0b12') }

export const riceGLSL = /* glsl */ `
  vec3 riceColor(vec2 t, vec3 color, vec3 dark, vec3 fleck) {
    float light = smoothstep(0.12, 0.92, t.r);
    return mix(dark, mix(color, fleck, smoothstep(0.4, 0.6, t.g)), light);
  }
`

/** What a corner of a rice mesh is on, in `aPart`: seaweed, the sushi's open end, or only rice. */
export const PART = { NORI: 0, END: 1, RICE: 2 }

/**
 * For everything made of rice but the field: sushi and the bowls in the shop. Lit at the
 * corners; its colours come with each instance (`aColor`, `aDark`, `aFleck`).
 */
export function createRiceMaterial() {
  const material = new MeshBasicMaterial({ color: 0xffffff })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRice = { value: riceTexture() }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute float aPart;
        attribute vec3 aColor;
        attribute vec3 aDark;
        attribute vec3 aFleck;
        varying vec2 vAt;
        varying vec2 vSize;
        varying float vPart;
        varying vec3 vColorA;
        varying vec3 vDark;
        varying vec3 vFleck;
        varying vec3 vLight;
        ${lightGLSL}`,
      )
      .replace(
        '#include <project_vertex>',
        /* glsl */ `#include <project_vertex>
        vAt = uv;
        vPart = aPart;
        vColorA = aColor;
        vDark = aDark;
        vFleck = aFleck;
        // Width and radius, in metres.
        vSize = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        vLight = toyLight(normalize(mat3(instanceMatrix) * normal));`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D uRice;
        varying vec2 vAt;
        varying vec2 vSize;
        varying float vPart;
        varying vec3 vColorA;
        varying vec3 vDark;
        varying vec3 vFleck;
        varying vec3 vLight;
        ${riceGLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        {
          bool side = vPart < 0.5;
          bool end = !side && vPart < 1.5;
          vec2 p = vAt * 2.0 - 1.0;
          vec2 at = side ? vec2(vAt.x * 6.2832 * vSize.y, vAt.y * vSize.x) : end ? p * vSize.y : vAt * vSize.y;
          vec4 t = texture2D(uRice, at / ${RICE_TILE.toFixed(1)});
          vec3 nori = vec3(0.012, 0.022, 0.024) * (0.95 + 0.45 * t.r);
          vec3 c = riceColor(t.rg, vColorA, vDark, vFleck);
          if (side) {
            // Creases across the seaweed, and where its end is stuck down: they show it rolls.
            float crease = abs(fract(vAt.x * 9.0) - 0.5);
            c = nori * (0.65 + 0.7 * smoothstep(0.0, 0.07, crease)) + vec3(0.02, 0.05, 0.035) * (1.0 - smoothstep(0.0, 0.02, abs(vAt.x - 0.5)));
          } else if (end) {
            float r = length(p);
            // The filling: a square of salmon, one of avocado and one of egg.
            vec2 q = abs(p - vec2(-0.09, 0.075));
            if (max(q.x, q.y) < 0.105) c = vec3(1.0, 0.2, 0.06);
            q = abs(p - vec2(0.12, 0.08));
            if (max(q.x * 1.25, q.y) < 0.1) c = vec3(0.25, 0.62, 0.08);
            q = abs(p - vec2(0.02, -0.12));
            if (max(q.x * 0.62, q.y) < 0.085) c = vec3(1.0, 0.68, 0.08);
            // All of it dark on a black shape.
            c = mix(c, nori, max(smoothstep(0.9, 0.93, r), step(vColorA.g, 0.006)));
          }
          diffuseColor.rgb = c * vLight;
        }`,
      )
  }
  material.customProgramCacheKey = () => 'rice-v2'
  return material
}
