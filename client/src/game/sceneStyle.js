/**
 * The scene's whole look in one place: a cyan sky with puffy clouds over orange brick walls,
 * bright green lawns, a bed of rice, and a track in loud toy colours.
 *
 * Colours are sRGB hex, exactly as you would pick them in an image editor.
 *
 * Light intensities are three.js physical units: a light of intensity PI (~3.14) lights
 * a surface facing it to its full colour. The sky fill plus the sun add up to a little
 * over that on the ground, which keeps the colours vivid without tone mapping.
 */

/** (skyColor and fogColor in shared/knobs.js start from the same two.) */
export const SKY = {
  top: '#19b9f2',
  /** At eye level. Fog uses the same colour, so far walls melt into the sky. */
  horizon: '#b8f4f4',
}

export const LIGHTS = {
  hemiSky: '#e8f8ff',
  hemiGround: '#a9b98f',
  hemiIntensity: 2.1,
  sunColor: '#fff4dc',
  sunIntensity: 1.75,
  /** From the south-west and high up: what you face looking north is in the light. */
  sunDirection: [-0.42, 0.78, 0.55],
  shadowSoftness: 2,
  shadowIntensity: 0.5,
}

export const PALETTE = {
  lawn: '#5fe03a',
  /** Grass along the tops of walls. */
  lip: '#4fe835',
  wall: '#ff8a2e',
  path: '#f4f4ff',
  /** The floor under the rice. */
  bare: '#cfc6f2',
  terracotta: '#e8743a',
  gold: '#ffc23a',
  gym: '#edbd6c',
  mat: '#ffd91f',
  red: '#f0283c',
  dark: '#2a2633',
  nori: '#1c2b28',
  wood: '#f0a042',
  slate: '#7f8db5',
  stone: '#c3c9dc',
  trunk: '#8a4d1c',
  leaf: '#4cf03c',
  leafDark: '#3bd72f',
  blossom: '#ffa9d6',
  blossomDark: '#ff86c2',
  arrow: '#ff2f3f',
}
